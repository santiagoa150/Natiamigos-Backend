import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { SystemModule } from '../../../domain/system-module';
import { SystemModuleRepository } from '../../../domain/port/system-module.repository';
import { SystemModuleRecordMapper } from './system-module-record.mapper';
import { SystemModuleRecord } from './system-module.entity';

/**
 * PostgresSystemModuleRepository is the PostgreSQL implementation of the SystemModuleRepository port.
 */
@Injectable()
export class PostgresSystemModuleRepository implements SystemModuleRepository {
    private readonly _mapper = new SystemModuleRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query system modules.
     */
    constructor(@InjectRepository(SystemModuleRecord) private readonly _repository: Repository<SystemModuleRecord>) {}

    /**
     * @inheritDoc
     */
    public async getEnabled(): Promise<SystemModule[]> {
        try {
            const records = await this._repository.find({ where: { enabled: true }, order: { name: 'ASC' } });
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async createIfNotExists(modules: SystemModule[]): Promise<void> {
        if (modules.length === 0) {
            return;
        }
        try {
            await this._repository
                .createQueryBuilder()
                .insert()
                .values(modules.map((module) => this._mapper.normalize(module)))
                .orIgnore()
                .execute();
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
