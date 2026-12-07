import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository, SelectQueryBuilder } from 'typeorm';
import { Exception } from '@shared/domain/error/exception';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { SharedErrorMessages } from '@shared/domain/error/shared-error.constant';
import type { Page } from '@shared/domain/pagination/pagination';
import { Client } from '../../../domain/client';
import { ClientRepository, ClientSearch } from '../../../domain/port/client.repository';
import { ClientRecordMapper } from './client-record.mapper';
import { ClientRecord } from './client.entity';

/**
 * Escapes the LIKE wildcards of a text, so it is matched literally.
 */
function escapeLike(text: string): string {
    return text.replace(/[\\%_]/g, '\\$&');
}

/**
 * Orders the clients as people read names: ignoring case and accents ("ana" before "Zoe", "Álvaro" near "Alba").
 */
function orderByName(query: SelectQueryBuilder<ClientRecord>): SelectQueryBuilder<ClientRecord> {
    return query
        .addSelect('lower(unaccent(client.name))', 'sort_name')
        .orderBy('sort_name', 'ASC')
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
            const { id, ...changes } = this._mapper.normalize(client);
            await this._repository.update({ id }, changes);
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
     * ordered by name the same way.
     */
    public async search({ pagination, text, ids }: ClientSearch): Promise<Page<Client>> {
        const page = { page: pagination.page, pageSize: pagination.pageSize };
        if (ids !== null && ids.length === 0) {
            return { items: [], total: 0, ...page };
        }

        try {
            const query = this._repository.createQueryBuilder('client');
            if (ids !== null) {
                query.andWhere('client.id IN (:...ids)', { ids });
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
            }

            const [records, total] = await orderByName(query)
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
            const records = await orderByName(query).getMany();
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
