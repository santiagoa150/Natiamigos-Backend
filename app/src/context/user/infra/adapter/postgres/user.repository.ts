import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { User } from '../../../domain/user';
import { UserRepository } from '../../../domain/port/user.repository';
import { EmailValueObject } from '../../../domain/value-object/email.value-object';
import { UserRecordMapper } from './user-record.mapper';
import { UserRecord } from './user.entity';

/**
 * PostgresUserRepository is the PostgreSQL implementation of the UserRepository port.
 */
@Injectable()
export class PostgresUserRepository implements UserRepository {
    private readonly _mapper = new UserRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query users.
     */
    constructor(@InjectRepository(UserRecord) private readonly _repository: Repository<UserRecord>) {}

    /**
     * @inheritDoc
     */
    public async create(user: User): Promise<void> {
        try {
            await this._repository.insert(this._mapper.normalize(user));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getById(id: IdValueObject): Promise<User | null> {
        try {
            const record = await this._repository.findOneBy({ id: id.toString() });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getByEmail(email: EmailValueObject): Promise<User | null> {
        try {
            const record = await this._repository.findOneBy({ email: email.toString() });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
