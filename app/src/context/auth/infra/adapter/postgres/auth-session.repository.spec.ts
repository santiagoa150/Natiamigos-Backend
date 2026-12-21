import { HttpStatus } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { LessThan } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { anAuthSession, SESSION_STARTED_AT } from '@test/support/builders';
import { exceptionOf } from '@test/support/unit';
import { AuthSessionRecordMapper } from './auth-session-record.mapper';
import type { AuthSessionRecord } from './auth-session.entity';
import { PostgresAuthSessionRepository } from './auth-session.repository';

describe('PostgresAuthSessionRepository', () => {
    const typeorm = { upsert: jest.fn(), findOneBy: jest.fn(), findOne: jest.fn(), delete: jest.fn() };
    const repository = new PostgresAuthSessionRepository(typeorm as unknown as Repository<AuthSessionRecord>);
    const failure = new Error('database down');

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('saves a session by its identifier, with the hashes of its tokens', async () => {
        const session = anAuthSession({ persistent: true });
        session.rotate('hash-2', SESSION_STARTED_AT);

        await repository.save(session);

        expect(typeorm.upsert).toHaveBeenCalledWith(
            expect.objectContaining({
                id: 'session-1',
                userId: 'user-1',
                tokenHash: 'hash-2',
                previousTokenHash: 'hash-1',
                rotatedAt: SESSION_STARTED_AT,
                persistent: true,
                createdAt: SESSION_STARTED_AT,
                revokedAt: null,
            }),
            ['id'],
        );
    });

    it('finds a session by its identifier, or null', async () => {
        const session = anAuthSession();
        session.revoke(SESSION_STARTED_AT);
        typeorm.findOneBy
            .mockResolvedValueOnce(new AuthSessionRecordMapper().normalize(session))
            .mockResolvedValue(null);

        const found = await repository.findById(new IdValueObject('session-1'));

        expect(found?.revokedAt?.toDate()).toBe(SESSION_STARTED_AT);
        expect(found?.previousTokenHash).toBeNull();
        expect(typeorm.findOneBy).toHaveBeenCalledWith({ id: 'session-1' });
        await expect(repository.findById(new IdValueObject('missing'))).resolves.toBeNull();
    });

    it('finds a session by the hash of its current or its replaced refresh token, or null', async () => {
        typeorm.findOne.mockResolvedValueOnce(new AuthSessionRecordMapper().normalize(anAuthSession()));

        expect((await repository.findByTokenHash('hash-1'))?.id.toString()).toBe('session-1');
        expect(typeorm.findOne).toHaveBeenCalledWith({
            where: [{ tokenHash: 'hash-1' }, { previousTokenHash: 'hash-1' }],
        });
        typeorm.findOne.mockResolvedValueOnce(null);
        await expect(repository.findByTokenHash('hash-9')).resolves.toBeNull();
    });

    it('deletes the expired sessions', async () => {
        await repository.deleteExpired(SESSION_STARTED_AT);

        expect(typeorm.delete).toHaveBeenCalledWith({ expiresAt: LessThan(SESSION_STARTED_AT) });
    });

    it.each<[string, () => Promise<unknown>]>([
        ['save', () => repository.save(anAuthSession())],
        ['findById', () => repository.findById(new IdValueObject('session-1'))],
        ['findByTokenHash', () => repository.findByTokenHash('hash-1')],
        ['deleteExpired', () => repository.deleteExpired(SESSION_STARTED_AT)],
    ])('%s turns a database failure into a 500', async (_method, run) => {
        for (const method of Object.values(typeorm)) {
            method.mockRejectedValueOnce(failure);
        }

        const error = await exceptionOf(run);

        expect(error.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });
});
