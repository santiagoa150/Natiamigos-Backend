import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository, SelectQueryBuilder } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import { escapeLike } from '@shared/infra/adapter/postgres/escape-like';
import type { Page } from '@shared/domain/pagination/pagination';
import { Client } from '../../../domain/client';
import { ClientRepository, ClientSearch } from '../../../domain/port/client.repository';
import { ClientRecordMapper } from './client-record.mapper';
import { ClientRecord } from './client.entity';

/** How people read names: ignoring case and accents ("ana" before "Zoe", "Álvaro" near "Alba"). */
const sortName = (name: string): string => `lower(unaccent(${name}))`;

/**
 * Orders the clients as people read names, keeping each dependent right below its holder: the holders and the clients
 * without dependents by their names, and the dependents of a holder after it, by their names too. A dependent whose
 * holder is not listed goes by its own name.
 * @param query - The query of the clients, aliased "client".
 * @param listed - The condition, on the alias "holder", that the holder is among the listed clients; the same filter
 * the clients have. Its parameters are those of the query.
 */
function orderByName(query: SelectQueryBuilder<ClientRecord>, listed: string | null): SelectQueryBuilder<ClientRecord> {
    const holder = (column: string): string =>
        `(SELECT "holder"."${column}" FROM "clients" "holder" WHERE "holder"."id" = "client"."holder_id"` +
        `${listed === null ? '' : ` AND ${listed}`})`;
    return query
        .addSelect(sortName(`coalesce(${holder('name')}, "client"."name")`), 'sort_family_name')
        .addSelect(`coalesce(${holder('id')}, "client"."id")`, 'sort_family_id')
        .addSelect(`${holder('id')} IS NOT NULL`, 'sort_dependent')
        .addSelect(sortName('"client"."name"'), 'sort_name')
        .orderBy('sort_family_name', 'ASC')
        .addOrderBy('sort_family_id', 'ASC')
        .addOrderBy('sort_dependent', 'ASC')
        .addOrderBy('sort_name', 'ASC')
        .addOrderBy('client.id', 'ASC');
}

/**
 * PostgresClientRepository is the PostgreSQL implementation of the ClientRepository port.
 */
@Injectable()
export class PostgresClientRepository implements ClientRepository {
    private readonly _mapper = new ClientRecordMapper();

    /**
     * @param _repository - The TypeORM repository used to persist and query clients.
     */
    constructor(@InjectRepository(ClientRecord) private readonly _repository: Repository<ClientRecord>) {}

    /**
     * @inheritDoc
     */
    public async create(client: Client): Promise<void> {
        try {
            await this._repository.insert(this._mapper.normalize(client));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async update(client: Client): Promise<void> {
        try {
            const { id, name, phone } = this._mapper.normalize(client);
            await this._repository.update({ id }, { name, phone });
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async updateHolder(client: Client): Promise<void> {
        try {
            const { id, holderId } = this._mapper.normalize(client);
            await this._repository.update({ id }, { holderId });
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getById(id: IdValueObject): Promise<Client | null> {
        try {
            const record = await this._repository.findOneBy({ id: id.toString() });
            return record ? this._mapper.create(record) : null;
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     * The name is matched ignoring case and accents ("jose" finds "José"); the phone, by its digits. The clients are
     * ordered by name the same way, each dependent right below its holder when the holder matches too.
     */
    public async search({ pagination, text, ids }: ClientSearch): Promise<Page<Client>> {
        const page = { page: pagination.page, pageSize: pagination.pageSize };
        if (ids !== null && ids.length === 0) {
            return { items: [], total: 0, ...page };
        }

        try {
            const query = this._repository.createQueryBuilder('client');
            const listed: string[] = [];
            if (ids !== null) {
                query.andWhere('client.id IN (:...ids)', { ids });
                listed.push('"holder"."id" IN (:...ids)');
            }
            if (text !== null) {
                const digits = text.replace(/\D/g, '');
                query.andWhere(
                    new Brackets((match) => {
                        match.where('unaccent(client.name) ILIKE unaccent(:name)', {
                            name: `%${escapeLike(text)}%`,
                        });
                        if (digits !== '') {
                            match.orWhere('client.phone LIKE :phone', { phone: `%${digits}%` });
                        }
                    }),
                );
                const phone = digits === '' ? '' : ' OR "holder"."phone" LIKE :phone';
                listed.push(`(unaccent("holder"."name") ILIKE unaccent(:name)${phone})`);
            }

            const [records, total] = await orderByName(query, listed.length === 0 ? null : listed.join(' AND '))
                .skip(pagination.offset)
                .take(pagination.pageSize)
                .getManyAndCount();
            return { items: records.map((record) => this._mapper.create(record)), total, ...page };
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getByIds(ids: readonly string[]): Promise<Client[]> {
        try {
            const query = this._repository.createQueryBuilder('client').where('client.id IN (:...ids)', { ids });
            const records = await orderByName(query, '"holder"."id" IN (:...ids)').getMany();
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getDependents(holderId: IdValueObject): Promise<Client[]> {
        try {
            const query = this._repository
                .createQueryBuilder('client')
                .where('client.holderId = :holderId', { holderId: holderId.toString() });
            const records = await orderByName(query, null).getMany();
            return records.map((record) => this._mapper.create(record));
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }

    /**
     * @inheritDoc
     */
    public async getExistingIds(ids: readonly string[]): Promise<string[]> {
        try {
            const records = await this._repository.find({ select: { id: true }, where: { id: In([...ids]) } });
            return records.map((record) => record.id);
        } catch (error) {
            throw new Exception(SharedErrorMessages.unexpectedDatabaseError(), HttpStatus.INTERNAL_SERVER_ERROR, error);
        }
    }
}
