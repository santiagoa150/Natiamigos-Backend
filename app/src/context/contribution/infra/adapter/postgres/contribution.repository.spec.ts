import { HttpStatus } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aContribution, RECORDED_AT } from '@test/support/builders';
import { exceptionOf } from '@test/support/unit';
import { ContributionRecordMapper } from './contribution-record.mapper';
import { ContributionRecord } from './contribution.entity';
import type { ContributionRow } from './contribution.entity';
import { PostgresContributionRepository } from './contribution.repository';

describe('PostgresContributionRepository', () => {
    const insert = {
        insert: jest.fn(),
        into: jest.fn(),
        values: jest.fn(),
        orUpdate: jest.fn(),
        returning: jest.fn(),
        execute: jest.fn(),
    };
    const typeorm = {
        createQueryBuilder: jest.fn(),
        delete: jest.fn(),
        find: jest.fn(),
        existsBy: jest.fn(),
    };
    const repository = new PostgresContributionRepository(typeorm as unknown as Repository<ContributionRecord>);
    const natilleraId = new IdValueObject('natillera-1');
    const clientId = new IdValueObject('client-1');
    const failure = new Error('database down');

    beforeEach(() => {
        jest.clearAllMocks();
        typeorm.createQueryBuilder.mockReturnValue(insert);
        for (const step of ['insert', 'into', 'values', 'orUpdate', 'returning'] as const) {
            insert[step].mockReturnValue(insert);
        }
    });

    it('saves a contribution replacing the amount of the month, keeping who first recorded it', async () => {
        const changedAt = new Date('2026-03-07T09:15:00.000Z');
        const row: ContributionRow = {
            natillera_id: 'natillera-1',
            client_id: 'client-1',
            month: 3,
            amount: 70_000,
            created_at: RECORDED_AT,
            created_by: 'user-1',
            updated_at: changedAt,
            updated_by: 'user-2',
        };
        insert.execute.mockResolvedValue({ raw: [row] });

        const stored = await repository.save(aContribution(3, 70_000));

        expect(insert.into).toHaveBeenCalledWith(ContributionRecord);
        expect(insert.values).toHaveBeenCalledWith(
            expect.objectContaining({
                natilleraId: 'natillera-1',
                clientId: 'client-1',
                month: 3,
                amount: 70_000,
                createdAt: RECORDED_AT,
                createdBy: 'user-1',
                updatedAt: RECORDED_AT,
                updatedBy: 'user-1',
            }),
        );
        expect(insert.orUpdate).toHaveBeenCalledWith(
            ['amount', 'updated_at', 'updated_by'],
            ['natillera_id', 'client_id', 'month'],
        );
        expect(insert.returning).toHaveBeenCalledWith('*');
        expect(stored.amount.toNumber()).toBe(70_000);
        expect(stored.audit.createdAt.toDate()).toBe(RECORDED_AT);
        expect(stored.audit.createdBy.toString()).toBe('user-1');
        expect(stored.audit.updatedAt.toDate()).toBe(changedAt);
        expect(stored.audit.updatedBy.toString()).toBe('user-2');
    });

    it('deletes the contribution of a month', async () => {
        await repository.delete(aContribution(3).slot);

        expect(typeorm.delete).toHaveBeenCalledWith({ natilleraId: 'natillera-1', clientId: 'client-1', month: 3 });
    });

    it('reads the contributions of a natillera and of a client', async () => {
        const record = new ContributionRecordMapper().normalize(aContribution(2));
        typeorm.find.mockResolvedValue([record]);

        expect((await repository.getByNatillera(natilleraId))[0].month.toNumber()).toBe(2);
        const [stored] = await repository.getByClient(natilleraId, clientId);
        expect(stored.amount.toNumber()).toBe(50_000);
        expect(stored.audit.updatedAt.toDate()).toBe(RECORDED_AT);
        expect(typeorm.find).toHaveBeenLastCalledWith({
            where: { natilleraId: 'natillera-1', clientId: 'client-1' },
            order: { month: 'ASC' },
        });
    });

    it('tells whether a client has contributions', async () => {
        typeorm.existsBy.mockResolvedValue(true);

        await expect(repository.existsForClient(natilleraId, clientId)).resolves.toBe(true);
    });

    it.each<[string, () => Promise<unknown>]>([
        ['save', () => repository.save(aContribution())],
        ['delete', () => repository.delete(aContribution().slot)],
        ['getByNatillera', () => repository.getByNatillera(natilleraId)],
        ['getByClient', () => repository.getByClient(natilleraId, clientId)],
        ['existsForClient', () => repository.existsForClient(natilleraId, clientId)],
    ])('%s turns a database failure into a 500', async (_method, run) => {
        for (const method of [insert.execute, typeorm.delete, typeorm.find, typeorm.existsBy]) {
            method.mockRejectedValueOnce(failure);
        }

        const error = await exceptionOf(run);

        expect(error.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });
});
