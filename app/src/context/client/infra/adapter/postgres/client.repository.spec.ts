import { HttpStatus } from '@nestjs/common';
import { Brackets } from 'typeorm';
import type { Repository, WhereExpressionBuilder } from 'typeorm';
import { Pagination } from '@shared/domain/pagination/pagination';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aClient } from '@test/support/builders';
import { exceptionOf } from '@test/support/unit';
import { ClientRecordMapper } from './client-record.mapper';
import type { ClientRecord } from './client.entity';
import { PostgresClientRepository } from './client.repository';

/** A TypeORM query builder whose methods chain and whose results the test sets. */
function queryBuilder(): Record<string, jest.Mock> {
    const builder: Record<string, jest.Mock> = {};
    for (const method of ['where', 'andWhere', 'addSelect', 'orderBy', 'addOrderBy', 'skip', 'take']) {
        builder[method] = jest.fn(() => builder);
    }
    builder.getManyAndCount = jest.fn();
    builder.getMany = jest.fn();
    return builder;
}

/** Runs the conditions of a Brackets on a fake builder, returning what they added. */
function conditionsOf(brackets: Brackets): unknown[][] {
    const calls: unknown[][] = [];
    const where = {
        where: (...args: unknown[]) => calls.push(['where', ...args]),
        orWhere: (...args: unknown[]) => calls.push(['orWhere', ...args]),
    };
    brackets.whereFactory(where as unknown as WhereExpressionBuilder);
    return calls;
}

describe('PostgresClientRepository', () => {
    const record = new ClientRecordMapper().normalize(aClient());
    let builder: Record<string, jest.Mock>;
    const typeorm = {
        insert: jest.fn(),
        update: jest.fn(),
        findOneBy: jest.fn(),
        find: jest.fn(),
        createQueryBuilder: jest.fn(),
    };
    const repository = new PostgresClientRepository(typeorm as unknown as Repository<ClientRecord>);
    const pagination = Pagination.create(2, 10);
    const failure = new Error('database down');

    beforeEach(() => {
        jest.clearAllMocks();
        builder = queryBuilder();
        builder.getManyAndCount.mockResolvedValue([[record], 11]);
        builder.getMany.mockResolvedValue([record]);
        typeorm.createQueryBuilder.mockReturnValue(builder);
    });

    it('creates and updates clients', async () => {
        await repository.create(aClient());
        await repository.update(aClient('client-1', 'Ana Pérez', null));

        expect(typeorm.insert).toHaveBeenCalledWith(expect.objectContaining({ id: 'client-1', phone: '3001234567' }));
        expect(typeorm.update).toHaveBeenCalledWith({ id: 'client-1' }, { name: 'Ana Pérez', phone: null });
    });

    it('reads a client by id, or null', async () => {
        typeorm.findOneBy.mockResolvedValueOnce(record).mockResolvedValueOnce(null);

        expect((await repository.getById(new IdValueObject('client-1')))?.name.toString()).toBe('Ana Pérez');
        expect(await repository.getById(new IdValueObject('client-9'))).toBeNull();
    });

    it('pages every client ordered by name, ignoring accents and case', async () => {
        const page = await repository.search({ pagination, text: null, ids: null });

        expect(page).toEqual({ items: [expect.anything()], total: 11, page: 2, pageSize: 10 });
        expect(builder.addSelect).toHaveBeenCalledWith('lower(unaccent(client.name))', 'sort_name');
        expect(builder.skip).toHaveBeenCalledWith(10);
        expect(builder.take).toHaveBeenCalledWith(10);
        expect(builder.andWhere).not.toHaveBeenCalled();
    });

    it('searches the name ignoring accents, escaping LIKE wildcards, and the phone by its digits', async () => {
        await repository.search({ pagination, text: '50%_a\\ 300', ids: ['client-1'] });

        expect(builder.andWhere).toHaveBeenCalledWith('client.id IN (:...ids)', { ids: ['client-1'] });
        const brackets = (builder.andWhere.mock.calls as unknown[][])[1][0] as Brackets;
        expect(conditionsOf(brackets)).toEqual([
            ['where', 'unaccent(client.name) ILIKE unaccent(:name)', { name: '%50\\%\\_a\\\\ 300%' }],
            ['orWhere', 'client.phone LIKE :phone', { phone: '%50300%' }],
        ]);
    });

    it('does not search the phone when the text has no digits', async () => {
        await repository.search({ pagination, text: 'ana', ids: null });

        expect(conditionsOf((builder.andWhere.mock.calls as unknown[][])[0][0] as Brackets)).toHaveLength(1);
    });

    it('gives an empty page without querying when no client can match', async () => {
        await expect(repository.search({ pagination, text: null, ids: [] })).resolves.toEqual({
            items: [],
            total: 0,
            page: 2,
            pageSize: 10,
        });
        expect(typeorm.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('reads clients by ids ordered by name', async () => {
        expect(await repository.getByIds(['client-1'])).toHaveLength(1);
        expect(builder.where).toHaveBeenCalledWith('client.id IN (:...ids)', { ids: ['client-1'] });
    });

    it('gives which of the ids exist', async () => {
        typeorm.find.mockResolvedValue([{ id: 'client-1' }]);

        await expect(repository.getExistingIds(['client-1', 'client-9'])).resolves.toEqual(['client-1']);
    });

    it.each<[string, () => Promise<unknown>]>([
        ['create', () => repository.create(aClient())],
        ['update', () => repository.update(aClient())],
        ['getById', () => repository.getById(new IdValueObject('client-1'))],
        ['search', () => repository.search({ pagination, text: null, ids: null })],
        ['getByIds', () => repository.getByIds(['client-1'])],
        ['getExistingIds', () => repository.getExistingIds(['client-1'])],
    ])('%s turns a database failure into a 500', async (_method, run) => {
        typeorm.insert.mockRejectedValueOnce(failure);
        typeorm.update.mockRejectedValueOnce(failure);
        typeorm.findOneBy.mockRejectedValueOnce(failure);
        typeorm.find.mockRejectedValueOnce(failure);
        builder.getManyAndCount.mockRejectedValueOnce(failure);
        builder.getMany.mockRejectedValueOnce(failure);

        expect((await exceptionOf(run)).getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });
});
