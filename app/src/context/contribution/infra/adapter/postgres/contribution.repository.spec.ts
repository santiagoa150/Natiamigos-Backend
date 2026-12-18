import { HttpStatus } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aContribution } from '@test/support/builders';
import { exceptionOf } from '@test/support/unit';
import { ContributionRecordMapper } from './contribution-record.mapper';
import type { ContributionRecord } from './contribution.entity';
import { PostgresContributionRepository } from './contribution.repository';

describe('PostgresContributionRepository', () => {
    const typeorm = { upsert: jest.fn(), delete: jest.fn(), find: jest.fn(), existsBy: jest.fn() };
    const repository = new PostgresContributionRepository(typeorm as unknown as Repository<ContributionRecord>);
    const natilleraId = new IdValueObject('natillera-1');
    const clientId = new IdValueObject('client-1');
    const failure = new Error('database down');

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('saves a contribution replacing the one of the same month', async () => {
        await repository.save(aContribution(3, 70_000));

        expect(typeorm.upsert).toHaveBeenCalledWith(
            expect.objectContaining({ natilleraId: 'natillera-1', clientId: 'client-1', month: 3, amount: 70_000 }),
            ['natilleraId', 'clientId', 'month'],
        );
    });

    it('deletes the contribution of a month', async () => {
        await repository.delete(aContribution(3).slot);

        expect(typeorm.delete).toHaveBeenCalledWith({ natilleraId: 'natillera-1', clientId: 'client-1', month: 3 });
    });

    it('reads the contributions of a natillera and of a client', async () => {
        const record = new ContributionRecordMapper().normalize(aContribution(2));
        typeorm.find.mockResolvedValue([record]);

        expect((await repository.getByNatillera(natilleraId))[0].month.toNumber()).toBe(2);
        expect((await repository.getByClient(natilleraId, clientId))[0].amount.toNumber()).toBe(50_000);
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
        for (const method of Object.values(typeorm)) {
            method.mockRejectedValueOnce(failure);
        }

        const error = await exceptionOf(run);

        expect(error.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });
});
