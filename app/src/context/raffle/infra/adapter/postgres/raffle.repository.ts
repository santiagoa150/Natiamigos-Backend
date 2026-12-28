import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, QueryFailedError, Raw, Repository } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Raffle, TICKETS_PER_BOOK } from '../../../domain/raffle';
import { RaffleRepository } from '../../../domain/port/raffle.repository';
import { OPEN_RAFFLE_STATUSES, RaffleStatus } from '../../../domain/value-object/raffle-status.value-object';
import { RaffleParticipantRecord } from './raffle-participant.entity';
import { RaffleRecordMapper } from './raffle-record.mapper';
import { RaffleRecord } from './raffle.entity';

const UNIQUE_VIOLATION = '23505';

/** Loads every raffle with its participants. */
const WITH_PARTICIPANTS = { participants: true } as const;

/**
 * PostgresRaffleRepository is the PostgreSQL implementation of the RaffleRepository port.
 */
@Injectable()
export class PostgresRaffleRepository implements RaffleRepository {
    private readonly _mapper = new RaffleRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query raffles.
     */
    constructor(@InjectRepository(RaffleRecord) private readonly _repository: Repository<RaffleRecord>) {}

    /**
     * @inheritDoc
     * The raffle and its participants are saved in one transaction. The unique index on the open raffle turns down a
     * second one, even when two start at the same time.
     */
    public async create(raffle: Raffle): Promise<boolean> {
        try {
            await this._repository.manager.transaction(async (manager) => {
                await manager.insert(RaffleRecord, this._mapper.normalize(raffle));
                await manager.insert(RaffleParticipantRecord, this._mapper.normalizeParticipants(raffle));
            });
            return true;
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
     * Updated only while it still selects numbers and every number of every ticket book is assigned, both checked in
     * the same statement, so two closes at the same time do not both succeed and a number unassigned meanwhile is not
     * missed.
     */
    public async closeSelection(raffle: Raffle): Promise<boolean> {
        try {
            const record = this._mapper.normalize(raffle);
            const result = await this._repository.update(
                {
                    id: record.id,
                    status: RaffleStatus.SELECTING_NUMBERS,
                    ticketBooks: Raw(
                        (column) =>
                            `${column} * ${TICKETS_PER_BOOK} = ` +
                            '(SELECT COUNT(*) FROM "raffle_tickets" WHERE "raffle_tickets"."raffle_id" = :raffleId)',
                        { raffleId: record.id },
                    ),
                },
                {
                    status: record.status,
                    selectionClosedAt: record.selectionClosedAt,
                    selectionClosedBy: record.selectionClosedBy,
                },
            );
            return (result.affected ?? 0) > 0;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     * Updated only while it is still in progress, so two finishes at the same time do not both succeed.
     */
    public async finish(raffle: Raffle): Promise<boolean> {
        try {
            const record = this._mapper.normalize(raffle);
            const result = await this._repository.update(
                { id: record.id, status: RaffleStatus.IN_PROGRESS },
                {
                    status: record.status,
                    profit: record.profit,
                    finishedAt: record.finishedAt,
                    finishedBy: record.finishedBy,
                },
            );
            return (result.affected ?? 0) > 0;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getById(id: IdValueObject): Promise<Raffle | null> {
        try {
            const record = await this._repository.findOne({
                where: { id: id.toString() },
                relations: WITH_PARTICIPANTS,
            });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getByNatillera(natilleraId: IdValueObject): Promise<Raffle[]> {
        try {
            const records = await this._repository.find({
                where: { natilleraId: natilleraId.toString() },
                relations: WITH_PARTICIPANTS,
                order: { startDate: 'DESC', createdAt: 'DESC' },
            });
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getOpen(): Promise<Raffle | null> {
        try {
            const record = await this._repository.findOne({
                where: { status: In(OPEN_RAFFLE_STATUSES) },
                relations: WITH_PARTICIPANTS,
            });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async existsOpen(natilleraId: IdValueObject): Promise<boolean> {
        try {
            return await this._repository.existsBy({
                natilleraId: natilleraId.toString(),
                status: In(OPEN_RAFFLE_STATUSES),
            });
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
