import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { Role } from '../../../domain/role';
import { RoleRepository } from '../../../domain/port/role.repository';
import { RoleNameValueObject } from '../../../domain/value-object/role-name.value-object';
import { RoleRecordMapper } from './role-record.mapper';
import { RoleRecord } from './role.entity';

/**
 * PostgresRoleRepository is the PostgreSQL implementation of the RoleRepository port.
 */
@Injectable()
export class PostgresRoleRepository implements RoleRepository {
    private readonly _mapper = new RoleRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query roles.
     */
    constructor(@InjectRepository(RoleRecord) private readonly _repository: Repository<RoleRecord>) {}

    /**
     * @inheritDoc
     */
    public async getByName(name: RoleNameValueObject): Promise<Role | null> {
        try {
            const record = await this._repository.findOne({
                where: { name: name.toString() },
                relations: { modules: true },
            });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
