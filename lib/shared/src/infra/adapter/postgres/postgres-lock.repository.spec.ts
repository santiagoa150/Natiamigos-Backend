import { HttpStatus } from '@nestjs/common';
import { Pool } from 'pg';
import { configWith, exceptionOf } from '@test/support/unit';
import { PostgresLockRepository } from './postgres-lock.repository';

jest.mock('pg', () => ({ Pool: jest.fn() }));

describe('PostgresLockRepository', () => {
    const connection = { query: jest.fn(), release: jest.fn() };
    const pool = { connect: jest.fn(), end: jest.fn() };
    let repository: PostgresLockRepository;

    beforeEach(() => {
        jest.clearAllMocks();
        (Pool as unknown as jest.Mock).mockImplementation(() => pool);
        pool.connect.mockResolvedValue(connection);
        connection.query.mockResolvedValue({ rows: [] });
        repository = new PostgresLockRepository(configWith({ POSTGRES_URI: 'postgresql://user@host/db' }));
    });

    it('opens its own small pool, with a bounded wait for the lock', () => {
        expect(Pool).toHaveBeenCalledWith({
            connectionString: 'postgresql://user@host/db',
            max: 5,
            options: '-c lock_timeout=10000',
        });
    });

    it('runs the work holding the advisory lock of the key, then frees it', async () => {
        const order: string[] = [];
        connection.query.mockImplementation((sql: string) => {
            order.push(sql.includes('unlock') ? 'unlock' : 'lock');
            return Promise.resolve({ rows: [] });
        });

        const result = await repository.runExclusive('key-1', () => {
            order.push('work');
            return Promise.resolve('done');
        });

        expect(result).toBe('done');
        expect(order).toEqual(['lock', 'work', 'unlock']);
        expect(connection.query).toHaveBeenCalledWith('SELECT pg_advisory_lock(hashtextextended($1, 0))', ['key-1']);
        expect(connection.release).toHaveBeenCalledWith();
    });

    it('frees the lock when the work fails', async () => {
        await expect(repository.runExclusive('key-1', () => Promise.reject(new Error('failed')))).rejects.toThrow(
            'failed',
        );

        expect(connection.query).toHaveBeenLastCalledWith('SELECT pg_advisory_unlock(hashtextextended($1, 0))', [
            'key-1',
        ]);
        expect(connection.release).toHaveBeenCalledWith();
    });

    it('answers a 409 when the lock is not free in time', async () => {
        connection.query.mockRejectedValueOnce(Object.assign(new Error('timeout'), { code: '55P03' }));
        const work = jest.fn();

        const error = await exceptionOf(() => repository.runExclusive('key-1', work));

        expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
        expect(work).not.toHaveBeenCalled();
        expect(connection.release).toHaveBeenCalled();
    });

    it('answers a 500 when the database cannot be reached', async () => {
        pool.connect.mockRejectedValueOnce(new Error('connection refused'));

        const error = await exceptionOf(() => repository.runExclusive('key-1', jest.fn()));

        expect(error.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
        expect(connection.release).not.toHaveBeenCalled();
    });

    it('discards the connection when the lock cannot be freed, which frees it', async () => {
        const failure = new Error('connection lost');
        connection.query.mockResolvedValueOnce({ rows: [] }).mockRejectedValueOnce(failure);

        await expect(repository.runExclusive('key-1', () => Promise.resolve(1))).resolves.toBe(1);

        expect(connection.release).toHaveBeenCalledWith(failure);
    });

    it('discards the connection even when the failure is not an Error', async () => {
        connection.query.mockResolvedValueOnce({ rows: [] }).mockRejectedValueOnce('lost');

        await repository.runExclusive('key-1', () => Promise.resolve(1));

        expect(connection.release).toHaveBeenCalledWith(true);
    });

    it('closes its pool when the application stops', async () => {
        await repository.onModuleDestroy();

        expect(pool.end).toHaveBeenCalled();
    });
});
