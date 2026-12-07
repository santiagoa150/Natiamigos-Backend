import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { Natillera } from '../../../domain/natillera';
import { NatilleraRepository } from '../../../domain/port/natillera.repository';
import { NatilleraStatus } from '../../../domain/value-object/natillera-status.value-object';
import { NatilleraYearValueObject } from '../../../domain/value-object/natillera-year.value-object';
import { NatilleraRecordMapper } from './natillera-record.mapper';
import { NatilleraRecord } from './natillera.entity';

/**
 * PostgresNatilleraRepository is the PostgreSQL implementation of the NatilleraRepository port.
 */
@Injectable()
export class PostgresNatilleraRepository implements NatilleraRepository {
    private readonly _mapper = new NatilleraRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query natilleras.
     */
    constructor(@InjectRepository(NatilleraRecord) private readonly _repository: Repository<NatilleraRecord>) {}

    /**
     * @inheritDoc
     */
    public async create(natillera: Natillera): Promise<void> {
        try {
            await this._repository.insert(this._mapper.normalize(natillera));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async update(natillera: Natillera): Promise<void> {
        try {
            await this._repository.save(this._mapper.normalize(natillera));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getActive(): Promise<Natillera | null> {
        try {
            const record = await this._repository.findOneBy({ status: NatilleraStatus.ACTIVE });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getAll(): Promise<Natillera[]> {
        try {
            const records = await this._repository.find({ order: { year: 'DESC' } });
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getByYear(year: NatilleraYearValueObject): Promise<Natillera | null> {
        try {
            const record = await this._repository.findOneBy({ year: year.toNumber() });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
