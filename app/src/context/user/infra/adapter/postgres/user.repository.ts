import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, QueryFailedError, Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { escapeLike } from '@shared/infra/adapter/postgres/escape-like';
import { User } from '../../../domain/user';
import { UserRepository } from '../../../domain/port/user.repository';
import { EmailValueObject } from '../../../domain/value-object/email.value-object';
import { UserRecordMapper } from './user-record.mapper';
import { UserRecord } from './user.entity';

/** The PostgreSQL error code of a unique constraint violation. */
const UNIQUE_VIOLATION = '23505';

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

    /**
     * @inheritDoc
     */
    public async getByClientId(clientId: IdValueObject): Promise<User | null> {
        try {
            const record = await this._repository.findOneBy({ clientId: clientId.toString() });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getByClientIds(clientIds: readonly string[]): Promise<User[]> {
        try {
            const records = await this._repository.findBy({ clientId: In([...clientIds]) });
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     * The name is matched and ordered ignoring case and accents ("jose" finds "José"); the email, ignoring case.
     */
    public async searchUnlinked(text: string | null, limit: number): Promise<User[]> {
        try {
            const query = this._repository.createQueryBuilder('account').where('account.client_id IS NULL');
            if (text !== null) {
                query.andWhere('(unaccent(account.name) ILIKE unaccent(:text) OR account.email ILIKE :text)', {
                    text: `%${escapeLike(text)}%`,
                });
            }
            const records = await query
                .addSelect('lower(unaccent(account.name))', 'sort_name')
                .orderBy('sort_name', 'ASC')
                .addOrderBy('account.id', 'ASC')
                .take(limit)
                .getMany();
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     * The user's row is updated only while it has no client, and the unique constraint on the client rejects a client
     * that another user took meanwhile.
     */
    public async linkClient(user: User): Promise<boolean> {
        try {
            const result = await this._repository.update(
                { id: user.id.toString(), clientId: IsNull() },
                { clientId: user.clientId?.toString() ?? null },
            );
            return (result.affected ?? 0) > 0;
        } catch (error) {
            if (
                error instanceof QueryFailedError &&
                (error.driverError as { code?: string }).code === UNIQUE_VIOLATION
            ) {
                return false;
            }
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async unlinkClient(clientId: IdValueObject): Promise<boolean> {
        try {
            const result = await this._repository.update({ clientId: clientId.toString() }, { clientId: null });
            return (result.affected ?? 0) > 0;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
