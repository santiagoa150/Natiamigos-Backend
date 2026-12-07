import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { Natillera } from '../../../domain/natillera';
import { NatilleraErrorMessages } from '../../../domain/error/natillera-error.constant';
import { NatilleraRepository } from '../../../domain/port/natillera.repository';
import { NatilleraStatus } from '../../../domain/value-object/natillera-status.value-object';
import { NatilleraYearValueObject } from '../../../domain/value-object/natillera-year.value-object';
import { NatilleraRecordMapper } from './natillera-record.mapper';
import { NatilleraClientRecord } from './natillera-client.entity';
import { NatilleraRecord } from './natillera.entity';

/** Every natillera is read with the clients that take part in it. */
const WITH_CLIENTS = { clients: true } as const;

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
     * The natillera and its clients are saved in one transaction.
     */
    public async create(natillera: Natillera): Promise<void> {
        try {
            await this._repository.manager.transaction(async (manager) => {
                await manager.insert(NatilleraRecord, this._mapper.normalize(natillera));
                await manager.insert(NatilleraClientRecord, this._mapper.normalizeClients(natillera));
            });
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     * Only the natillera's own columns are saved: clients join it through addClient.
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
     * The natillera's row is locked while its clients are counted, so clients joining at the same time wait for each
     * other and the limit is checked against the clients actually saved.
     */
    public async addClient(natillera: Natillera, clientId: IdValueObject): Promise<void> {
        const natilleraId = natillera.id.toString();
        const limit = natillera.clientLimit.toNumber();
        await this.changeClients(natilleraId, async (manager, count) => {
            if (count >= limit) {
                throw new Exception(
                    NatilleraErrorMessages.clientLimitReached(natillera.year.toNumber(), limit),
                    HttpStatus.CONFLICT,
                );
            }
            await manager.insert(NatilleraClientRecord, { natilleraId, clientId: clientId.toString() });
        });
    }

    /**
     * @inheritDoc
     * Like addClient, the natillera's row is locked while its clients are counted.
     */
    public async removeClient(natillera: Natillera, clientId: IdValueObject): Promise<void> {
        const natilleraId = natillera.id.toString();
        await this.changeClients(natilleraId, async (manager, count) => {
            if (count <= 1) {
                throw new Exception(NatilleraErrorMessages.lastClient(natillera.year.toNumber()), HttpStatus.CONFLICT);
            }
            await manager.delete(NatilleraClientRecord, { natilleraId, clientId: clientId.toString() });
        });
    }

    /**
     * Changes the clients of a natillera in a transaction that locks its row, so changes to the same natillera run
     * one after the other.
     * @param natilleraId - The identifier of the natillera.
     * @param change - The change, given how many clients the natillera has now.
     */
    private async changeClients(
        natilleraId: string,
        change: (manager: EntityManager, count: number) => Promise<void>,
    ): Promise<void> {
        try {
            await this._repository.manager.transaction(async (manager) => {
                await manager.findOne(NatilleraRecord, {
                    where: { id: natilleraId },
                    lock: { mode: 'pessimistic_write' },
                });
                const count = await manager.count(NatilleraClientRecord, { where: { natilleraId } });
                await change(manager, count);
            });
        } catch (error) {
            if (error instanceof Exception) {
                throw error;
            }
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getActive(): Promise<Natillera | null> {
        try {
            const record = await this._repository.findOne({
                where: { status: NatilleraStatus.ACTIVE },
                relations: WITH_CLIENTS,
            });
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
            const records = await this._repository.find({ relations: WITH_CLIENTS, order: { year: 'DESC' } });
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
            const record = await this._repository.findOne({
                where: { year: year.toNumber() },
                relations: WITH_CLIENTS,
            });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getById(id: IdValueObject): Promise<Natillera | null> {
        try {
            const record = await this._repository.findOne({ where: { id: id.toString() }, relations: WITH_CLIENTS });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
