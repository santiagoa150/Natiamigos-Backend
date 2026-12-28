import { HttpStatus } from '@nestjs/common';
import { In, QueryFailedError } from 'typeorm';
import type { FindOperator, Repository } from 'typeorm';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { aRaffle, RAFFLE_SELECTION_CLOSED_AT, RAFFLE_STARTED_AT } from '@test/support/builders';
import { exceptionOf } from '@test/support/unit';
import { RaffleParticipantRecord } from './raffle-participant.entity';
import { RaffleRecordMapper } from './raffle-record.mapper';
import { RaffleRecord } from './raffle.entity';
import { PostgresRaffleRepository } from './raffle.repository';

const CLOSED_AT = new Date('2026-03-06T15:00:00.000Z');
const FINISHED_AT = new Date('2026-03-28T20:00:00.000Z');

function aParticipant(clientId: string, tickets = 300): RaffleParticipantRecord {
    return Object.assign(new RaffleParticipantRecord(), { raffleId: 'raffle-1', clientId, tickets });
}

const PARTICIPANTS = [aParticipant('client-1'), aParticipant('client-2'), aParticipant('client-3')];

function aRecord(overrides: Partial<RaffleRecord> = {}): RaffleRecord {
    return Object.assign(new RaffleRecord(), {
        id: 'raffle-1',
        natilleraId: 'natillera-1',
        startDate: '2026-03-01',
        drawDate: '2026-03-28',
        status: 'IN_PROGRESS',
        ticketBooks: 9,
        ticketPrice: 20_000,
        ticketsPerClient: 300,
        homogeneous: true,
        assignedTickets: 900,
        profit: null,
        createdAt: RAFFLE_STARTED_AT,
        createdBy: 'user-1',
        selectionClosedAt: RAFFLE_SELECTION_CLOSED_AT,
        selectionClosedBy: 'user-1',
        finishedAt: null,
        finishedBy: null,
        participants: PARTICIPANTS,
        ...overrides,
    });
}

/** A record as it is saved: without its participants, saved apart, nor the count of its assigned tickets. */
function saved(record: RaffleRecord): RaffleRecord {
    const columns: Partial<RaffleRecord> = { ...record };
    delete columns.participants;
    delete columns.assignedTickets;
    return Object.assign(new RaffleRecord(), columns);
}

function uniqueViolation(): QueryFailedError {
    return new QueryFailedError('INSERT', [], Object.assign(new Error('duplicate key'), { code: '23505' }));
}

describe('RaffleRecordMapper', () => {
    const mapper = new RaffleRecordMapper();

    it('converts a raffle in progress both ways', () => {
        const record = aRecord();
        const raffle = mapper.create(record);

        expect(mapper.normalize(raffle)).toEqual(saved(record));
        expect(mapper.normalizeParticipants(raffle)).toEqual(PARTICIPANTS);
    });

    it('converts a raffle that selects numbers, not homogeneous, both ways', () => {
        const participants = [aParticipant('client-1', 34), aParticipant('client-2', 33), aParticipant('client-3', 33)];
        const record = aRecord({
            status: 'SELECTING_NUMBERS',
            ticketBooks: 1,
            ticketsPerClient: 34,
            homogeneous: false,
            assignedTickets: 40,
            selectionClosedAt: null,
            selectionClosedBy: null,
            participants,
        });
        const raffle = mapper.create(record);

        expect(raffle.assignedTickets.toNumber()).toBe(40);
        expect(raffle.pendingTickets).toBe(60);

        expect(mapper.normalize(raffle)).toEqual(saved(record));
        expect(mapper.normalizeParticipants(raffle)).toEqual(participants);
    });

    it('converts a finished raffle both ways', () => {
        const record = aRecord({
            status: 'FINISHED',
            profit: 9_000_000,
            finishedAt: FINISHED_AT,
            finishedBy: 'user-3',
        });

        expect(mapper.normalize(mapper.create(record))).toEqual(saved(record));
    });

    it('rejects a record loaded without its participants', () => {
        expect(() => mapper.create(aRecord({ participants: undefined }))).toThrow('participants');
    });
});

describe('PostgresRaffleRepository', () => {
    const manager = { insert: jest.fn() };
    const typeorm = {
        manager: { transaction: jest.fn((work: (inner: typeof manager) => Promise<unknown>) => work(manager)) },
        update: jest.fn(),
        findOne: jest.fn(),
        find: jest.fn(),
        existsBy: jest.fn(),
    };
    const repository = new PostgresRaffleRepository(typeorm as unknown as Repository<RaffleRecord>);
    const natilleraId = new IdValueObject('natillera-1');
    const failure = new Error('database down');
    const open = In(['SELECTING_NUMBERS', 'IN_PROGRESS']);

    beforeEach(() => jest.clearAllMocks());

    it('creates a raffle with its participants in one transaction', async () => {
        manager.insert.mockResolvedValue({});

        await expect(repository.create(aRaffle())).resolves.toBe(true);
        expect(typeorm.manager.transaction).toHaveBeenCalledTimes(1);
        expect(manager.insert).toHaveBeenNthCalledWith(1, RaffleRecord, saved(aRecord()));
        expect(manager.insert).toHaveBeenNthCalledWith(2, RaffleParticipantRecord, PARTICIPANTS);
    });

    it('does not create a raffle while another one is open', async () => {
        manager.insert.mockRejectedValue(uniqueViolation());

        await expect(repository.create(aRaffle())).resolves.toBe(false);
    });

    it('closes the selection of a raffle only while it selects numbers and has every number assigned', async () => {
        const raffle = aRaffle({ status: 'SELECTING_NUMBERS', selectionClosedAt: null, selectionClosedBy: null });
        raffle.closeSelection('user-3', CLOSED_AT);
        typeorm.update.mockResolvedValueOnce({ affected: 1 }).mockResolvedValueOnce({});

        await expect(repository.closeSelection(raffle)).resolves.toBe(true);
        await expect(repository.closeSelection(raffle)).resolves.toBe(false);
        const [where, changes] = typeorm.update.mock.calls[0] as [Record<string, unknown>, unknown];
        expect(changes).toEqual({ status: 'IN_PROGRESS', selectionClosedAt: CLOSED_AT, selectionClosedBy: 'user-3' });
        expect(where).toMatchObject({ id: 'raffle-1', status: 'SELECTING_NUMBERS' });
        const assigned = where.ticketBooks as FindOperator<number>;
        expect(assigned.getSql?.('"ticket_books"')).toBe(
            '"ticket_books" * 100 = (SELECT COUNT(*) FROM "raffle_tickets" WHERE "raffle_tickets"."raffle_id" = :raffleId)',
        );
        expect(assigned.objectLiteralParameters).toEqual({ raffleId: 'raffle-1' });
    });

    it('finishes a raffle only while it is in progress', async () => {
        const raffle = aRaffle();
        raffle.finish(9_000_000, 'user-3', FINISHED_AT);
        typeorm.update.mockResolvedValueOnce({ affected: 1 }).mockResolvedValueOnce({ affected: 0 });

        await expect(repository.finish(raffle)).resolves.toBe(true);
        await expect(repository.finish(raffle)).resolves.toBe(false);
        expect(typeorm.update).toHaveBeenCalledWith(
            { id: 'raffle-1', status: 'IN_PROGRESS' },
            { status: 'FINISHED', profit: 9_000_000, finishedAt: FINISHED_AT, finishedBy: 'user-3' },
        );
    });

    it('takes a finish without the affected rows as not saved', async () => {
        const raffle = aRaffle();
        raffle.finish(0, 'user-3', FINISHED_AT);
        typeorm.update.mockResolvedValue({});

        await expect(repository.finish(raffle)).resolves.toBe(false);
    });

    it('finds a raffle by its id with its participants, or null', async () => {
        typeorm.findOne.mockResolvedValueOnce(aRecord()).mockResolvedValueOnce(null);

        const raffle = await repository.getById(new IdValueObject('raffle-1'));

        expect(raffle?.id.toString()).toBe('raffle-1');
        expect(raffle?.distribution.participants).toHaveLength(3);
        await expect(repository.getById(new IdValueObject('raffle-9'))).resolves.toBeNull();
        expect(typeorm.findOne).toHaveBeenCalledWith({ where: { id: 'raffle-1' }, relations: { participants: true } });
    });

    it('finds the raffles of a natillera with their participants, the latest to start first', async () => {
        typeorm.find.mockResolvedValue([aRecord({ id: 'raffle-2' }), aRecord()]);

        const raffles = await repository.getByNatillera(natilleraId);

        expect(raffles.map((raffle) => raffle.id.toString())).toEqual(['raffle-2', 'raffle-1']);
        expect(typeorm.find).toHaveBeenCalledWith({
            where: { natilleraId: 'natillera-1' },
            relations: { participants: true },
            order: { startDate: 'DESC', createdAt: 'DESC' },
        });
    });

    it('finds the open raffle, or null', async () => {
        typeorm.findOne.mockResolvedValueOnce(aRecord()).mockResolvedValueOnce(null);

        expect((await repository.getOpen())?.id.toString()).toBe('raffle-1');
        await expect(repository.getOpen()).resolves.toBeNull();
        expect(typeorm.findOne).toHaveBeenCalledWith({ where: { status: open }, relations: { participants: true } });
    });

    it('tells whether a natillera has an open raffle', async () => {
        typeorm.existsBy.mockResolvedValue(true);

        await expect(repository.existsOpen(natilleraId)).resolves.toBe(true);
        expect(typeorm.existsBy).toHaveBeenCalledWith({ natilleraId: 'natillera-1', status: open });
    });

    it.each([
        ['create', (): Promise<unknown> => repository.create(aRaffle()), () => manager.insert],
        ['closeSelection', (): Promise<unknown> => repository.closeSelection(aRaffle()), () => typeorm.update],
        ['finish', (): Promise<unknown> => repository.finish(aRaffle()), () => typeorm.update],
        ['getById', (): Promise<unknown> => repository.getById(new IdValueObject('raffle-1')), () => typeorm.findOne],
        ['getByNatillera', (): Promise<unknown> => repository.getByNatillera(natilleraId), () => typeorm.find],
        ['getOpen', (): Promise<unknown> => repository.getOpen(), () => typeorm.findOne],
        ['existsOpen', (): Promise<unknown> => repository.existsOpen(natilleraId), () => typeorm.existsBy],
    ] as const)('wraps the database errors of %s', async (_name, run, method) => {
        method().mockRejectedValue(failure);

        const error = await exceptionOf(run);

        expect(error.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
        expect(error.privateError).toBe(failure);
    });

    it('wraps a query error that is not a unique violation when creating', async () => {
        manager.insert.mockRejectedValue(new QueryFailedError('INSERT', [], new Error('syntax error')));

        expect((await exceptionOf(() => repository.create(aRaffle()))).getStatus()).toBe(
            HttpStatus.INTERNAL_SERVER_ERROR,
        );
    });
});
