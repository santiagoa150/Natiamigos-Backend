import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { AuthSession } from '../../../domain/auth-session';
import { AuthSessionRepository } from '../../../domain/port/auth-session.repository';
import { AuthSessionRecordMapper } from './auth-session-record.mapper';
import { AuthSessionRecord } from './auth-session.entity';

/**
 * PostgresAuthSessionRepository is the PostgreSQL implementation of the AuthSessionRepository port.
 */
@Injectable()
export class PostgresAuthSessionRepository implements AuthSessionRepository {
    private readonly _mapper = new AuthSessionRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query sessions.
     */
    constructor(@InjectRepository(AuthSessionRecord) private readonly _repository: Repository<AuthSessionRecord>) {}

    /**
     * @inheritDoc
     */
    public async save(session: AuthSession): Promise<void> {
        try {
            await this._repository.upsert(this._mapper.normalize(session), ['id']);
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async findById(id: IdValueObject): Promise<AuthSession | null> {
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
    public async findByTokenHash(tokenHash: string): Promise<AuthSession | null> {
        try {
            const record = await this._repository.findOne({
                where: [{ tokenHash }, { previousTokenHash: tokenHash }],
            });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async deleteExpired(now: Date): Promise<void> {
        try {
            await this._repository.delete({ expiresAt: LessThan(now) });
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
