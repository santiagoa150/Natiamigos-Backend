import { HttpStatus } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aNatillera } from '@test/support/builders';
import { exceptionOf } from '@test/support/unit';
import { NatilleraYearValueObject } from '../../../domain/value-object/natillera-year.value-object';
import { NatilleraClientRecord } from './natillera-client.entity';
import { NatilleraRecordMapper } from './natillera-record.mapper';
import { NatilleraRecord } from './natillera.entity';
import { PostgresNatilleraRepository } from './natillera.repository';

function aRecord(): NatilleraRecord {
    const mapper = new NatilleraRecordMapper();
    const natillera = aNatillera();
    return Object.assign(mapper.normalize(natillera), { clients: mapper.normalizeClients(natillera) });
}

describe('PostgresNatilleraRepository', () => {
    const manager = { insert: jest.fn(), findOne: jest.fn(), count: jest.fn(), delete: jest.fn() };
    const typeorm = {
        manager: { transaction: jest.fn((work: (m: typeof manager) => Promise<void>) => work(manager)) },
        save: jest.fn(),
        findOne: jest.fn(),
        find: jest.fn(),
    };
    const repository = new PostgresNatilleraRepository(typeorm as unknown as Repository<NatilleraRecord>);
    const failure = new Error('database down');

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('creates the natillera and its clients in one transaction', async () => {
        await repository.create(aNatillera());

        expect(typeorm.manager.transaction).toHaveBeenCalledTimes(1);
        expect(manager.insert).toHaveBeenCalledWith(NatilleraRecord, expect.objectContaining({ year: 2026 }));
        expect(manager.insert).toHaveBeenCalledWith(NatilleraClientRecord, [
            expect.objectContaining({ natilleraId: 'natillera-1', clientId: 'client-1' }),
            expect.objectContaining({ natilleraId: 'natillera-1', clientId: 'client-2' }),
        ]);
    });

    it('saves the changes of a natillera', async () => {
        await repository.update(aNatillera({ status: 'FINISHED' }));

        expect(typeorm.save).toHaveBeenCalledWith(expect.objectContaining({ status: 'FINISHED' }));
    });

    it('adds a client locking the natillera row while it counts its clients', async () => {
        manager.count.mockResolvedValue(2);

        await repository.addClient(aNatillera(), new IdValueObject('client-3'));

        expect(manager.findOne).toHaveBeenCalledWith(NatilleraRecord, {
            where: { id: 'natillera-1' },
            lock: { mode: 'pessimistic_write' },
        });
        expect(manager.insert).toHaveBeenCalledWith(NatilleraClientRecord, {
            natilleraId: 'natillera-1',
            clientId: 'client-3',
        });
    });

    it('does not add a client past the limit reached in the meantime', async () => {
        manager.count.mockResolvedValue(3);

        const error = await exceptionOf(() => repository.addClient(aNatillera(), new IdValueObject('client-3')));

        expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
        expect(manager.insert).not.toHaveBeenCalled();
    });

    it('removes a client', async () => {
        manager.count.mockResolvedValue(2);

        await repository.removeClient(aNatillera(), new IdValueObject('client-1'));

        expect(manager.delete).toHaveBeenCalledWith(NatilleraClientRecord, {
            natilleraId: 'natillera-1',
            clientId: 'client-1',
        });
    });

    it('does not remove the last client left in the meantime', async () => {
        manager.count.mockResolvedValue(1);

        const error = await exceptionOf(() => repository.removeClient(aNatillera(), new IdValueObject('client-1')));

        expect(error.message).toContain('last client');
        expect(manager.delete).not.toHaveBeenCalled();
    });

    it('reads the natilleras with their clients', async () => {
        typeorm.findOne.mockResolvedValue(aRecord());
        typeorm.find.mockResolvedValue([aRecord()]);

        expect((await repository.getActive())?.clientIds.map(String)).toEqual(['client-1', 'client-2']);
        expect((await repository.getByYear(NatilleraYearValueObject.create(2026)))?.year.toNumber()).toBe(2026);
        expect((await repository.getById(new IdValueObject('natillera-1')))?.id.toString()).toBe('natillera-1');
        expect(await repository.getAll()).toHaveLength(1);
        expect(typeorm.find).toHaveBeenCalledWith({ relations: { clients: true }, order: { year: 'DESC' } });
    });

    it('gives null for a natillera that does not exist', async () => {
        typeorm.findOne.mockResolvedValue(null);

        expect(await repository.getActive()).toBeNull();
        expect(await repository.getByYear(NatilleraYearValueObject.create(2026))).toBeNull();
        expect(await repository.getById(new IdValueObject('natillera-9'))).toBeNull();
    });

    it('reads a natillera saved without clients', async () => {
        typeorm.findOne.mockResolvedValue(Object.assign(aRecord(), { clients: undefined }));

        expect((await repository.getActive())?.clientIds).toEqual([]);
    });

    it.each<[string, () => Promise<unknown>]>([
        ['create', () => repository.create(aNatillera())],
        ['update', () => repository.update(aNatillera())],
        ['addClient', () => repository.addClient(aNatillera(), new IdValueObject('client-3'))],
        ['getActive', () => repository.getActive()],
        ['getAll', () => repository.getAll()],
        ['getByYear', () => repository.getByYear(NatilleraYearValueObject.create(2026))],
        ['getById', () => repository.getById(new IdValueObject('natillera-1'))],
    ])('%s turns a database failure into a 500', async (_method, run) => {
        typeorm.manager.transaction.mockRejectedValueOnce(failure);
        typeorm.save.mockRejectedValueOnce(failure);
        typeorm.findOne.mockRejectedValueOnce(failure);
        typeorm.find.mockRejectedValueOnce(failure);

        const error = await exceptionOf(run);

        expect(error.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
        expect(error.privateError).toBe(failure);
    });
});
