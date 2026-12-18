import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Contribution, ContributionSlot } from '../../../domain/contribution';
import { ContributionRepository } from '../../../domain/port/contribution.repository';
import { ContributionRecordMapper } from './contribution-record.mapper';
import { ContributionRecord } from './contribution.entity';
import type { ContributionRow } from './contribution.entity';

/** The columns a new record of a month replaces; who first recorded the contribution, and when, are kept. */
const REPLACED_COLUMNS = ['amount', 'updated_at', 'updated_by'];
const SLOT_COLUMNS = ['natillera_id', 'client_id', 'month'];

/**
 * PostgresContributionRepository is the PostgreSQL implementation of the ContributionRepository port.
 */
@Injectable()
export class PostgresContributionRepository implements ContributionRepository {
    private readonly _mapper = new ContributionRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query contributions.
     */
    constructor(@InjectRepository(ContributionRecord) private readonly _repository: Repository<ContributionRecord>) {}

    /**
     * @inheritDoc
     * Inserted or, if the client already has a contribution for that month, updated in a single statement that also
     * returns the stored row, so two saves of the same month never fail.
     */
    public async save(contribution: Contribution): Promise<Contribution> {
        try {
            const result = await this._repository
                .createQueryBuilder()
                .insert()
                .into(ContributionRecord)
                .values(this._mapper.normalize(contribution))
                .orUpdate(REPLACED_COLUMNS, SLOT_COLUMNS)
                .returning('*')
                .execute();
            const [row] = result.raw as ContributionRow[];
            return this._mapper.fromRow(row);
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async delete(slot: ContributionSlot): Promise<void> {
        try {
            await this._repository.delete({
                natilleraId: slot.natilleraId.toString(),
                clientId: slot.clientId.toString(),
                month: slot.month.toNumber(),
            });
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getByNatillera(natilleraId: IdValueObject): Promise<Contribution[]> {
        try {
            const records = await this._repository.find({
                where: { natilleraId: natilleraId.toString() },
                order: { clientId: 'ASC', month: 'ASC' },
            });
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getByClient(natilleraId: IdValueObject, clientId: IdValueObject): Promise<Contribution[]> {
        try {
            const records = await this._repository.find({
                where: { natilleraId: natilleraId.toString(), clientId: clientId.toString() },
                order: { month: 'ASC' },
            });
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async existsForClient(natilleraId: IdValueObject, clientId: IdValueObject): Promise<boolean> {
        try {
            return await this._repository.existsBy({
                natilleraId: natilleraId.toString(),
                clientId: clientId.toString(),
            });
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
