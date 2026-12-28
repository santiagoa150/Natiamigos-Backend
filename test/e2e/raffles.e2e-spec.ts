import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import type { Response } from 'supertest';
import { natilleraRafflesLockKey } from '../../app/src/context/natillera/app/natillera-raffles.lock';
import { E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

interface RaffleBody {
    id: string;
    natilleraId: string;
    startDate: string;
    drawDate: string;
    status: string;
    ticketBooks: number;
    ticketPrice: number;
    collected: number;
    clients: number;
    ticketsPerClient: number;
    homogeneous: boolean;
    shortClientIds: string[];
    assignedTickets: number;
    profit: number | null;
    createdAt: string;
    createdBy: string;
    selectionClosedAt: string | null;
    selectionClosedBy: string | null;
    finishedAt: string | null;
    finishedBy: string | null;
}

interface RaffleDetailBody extends RaffleBody {
    participants: { clientId: string; name: string | null; tickets: number }[];
}

const DATES = { startDate: '2026-03-01', drawDate: '2026-03-28' };

describe('Raffles (e2e)', () => {
    let app: E2eApp;
    let owner: E2eUser;
    let admin: E2eUser;
    let ana: string;
    let beto: string;
    let carla: string;
    let natilleraId: string;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    beforeEach(async () => {
        await app.reset();
        owner = await app.createUser('OWNER');
        admin = await app.createUser('ADMIN');
        carla = await app.createClient(owner, 'Carla');
        ana = await app.createClient(owner, 'Ana');
        beto = await app.createClient(owner, 'Beto');
        ({ id: natilleraId } = await app.createNatillera(owner, 2026, [ana, beto, carla]));
    });

    afterAll(async () => {
        await app.close();
    });

    const raffles = (path = '', natillera = natilleraId) => `/api/natilleras/${natillera}/raffles${path}`;
    const as = (user: E2eUser) => ({
        get: (path: string) => app.http().get(path).auth(user.token, { type: 'bearer' }),
        post: (path: string, body: object = {}) =>
            app.http().post(path).auth(user.token, { type: 'bearer' }).send(body),
    });
    const start = (body: object = DATES, user = owner) => as(user).post(raffles(), body);
    const closeSelection = (raffleId: string, user = owner) => as(user).post(raffles(`/${raffleId}/close-selection`));
    const finish = (raffleId: string, profit: unknown, user = owner) =>
        as(user).post(raffles(`/${raffleId}/finish`), { profit });
    /**
     * Assigns the numbers of a raffle to its clients, in the order of their identifiers, from book 1 number 00 on;
     * those already assigned stay. There is no endpoint for it yet. The last `leave` numbers are then unassigned.
     */
    const assignNumbers = async (raffleId: string, leave = 0) => {
        await app.sql(
            `INSERT INTO raffle_tickets (raffle_id, book, number, client_id)
             SELECT p.raffle_id, s.n / 100 + 1, s.n % 100, p.client_id
             FROM (
                 SELECT raffle_id, client_id, tickets, SUM(tickets) OVER (ORDER BY client_id) - tickets AS first
                 FROM raffle_participants WHERE raffle_id = $1
             ) p
             CROSS JOIN LATERAL generate_series(p.first, p.first + p.tickets - 1) AS s(n)
             ON CONFLICT DO NOTHING`,
            [raffleId],
        );
        await app.sql(
            `DELETE FROM raffle_tickets WHERE raffle_id = $1 AND (book, number) IN (
                 SELECT book, number FROM raffle_tickets WHERE raffle_id = $1
                 ORDER BY book DESC, number DESC LIMIT $2
             )`,
            [raffleId, leave],
        );
    };
    /** Starts a raffle, assigns its numbers and closes its selection, so it is in progress. */
    const startInProgress = async (body: object = DATES) => {
        const { id } = (await start(body).expect(201)).body as RaffleBody;
        await assignNumbers(id);
        await closeSelection(id).expect(200);
        return id;
    };
    const codeOf = (response: Response) => (response.body as { code: string }).code;

    it('starts a raffle selecting numbers, puts it in progress and finishes it by hand with its profit', async () => {
        const started = (await start().expect(201)).body as RaffleBody;

        expect(started).toEqual({
            id: expect.any(String) as string,
            natilleraId,
            ...DATES,
            status: 'SELECTING_NUMBERS',
            ticketBooks: 9,
            ticketPrice: 20_000,
            collected: 18_000_000,
            clients: 3,
            ticketsPerClient: 300,
            homogeneous: true,
            shortClientIds: [],
            assignedTickets: 0,
            profit: null,
            createdAt: expect.any(String) as string,
            createdBy: owner.id,
            selectionClosedAt: null,
            selectionClosedBy: null,
            finishedAt: null,
            finishedBy: null,
        });
        expect((await as(owner).get(raffles()).expect(200)).body).toEqual([started]);
        expect(codeOf(await finish(started.id, 9_000_000).expect(409))).toBe('RAFFLE_SELECTING_NUMBERS');
        expect(codeOf(await closeSelection(started.id).expect(409))).toBe('RAFFLE_NUMBERS_PENDING');

        await assignNumbers(started.id, 1);
        const pending = (await closeSelection(started.id).expect(409)).body as { code: string; message: string };
        expect(pending.code).toBe('RAFFLE_NUMBERS_PENDING');
        expect(pending.message).toContain('has 1 of its 900 numbers not assigned');
        expect((await as(owner).get(raffles()).expect(200)).body).toEqual([{ ...started, assignedTickets: 899 }]);

        await assignNumbers(started.id);
        const inProgress = (await closeSelection(started.id, admin).expect(200)).body as RaffleBody;
        expect(inProgress).toEqual({
            ...started,
            assignedTickets: 900,
            status: 'IN_PROGRESS',
            selectionClosedAt: expect.any(String) as string,
            selectionClosedBy: admin.id,
        });
        expect(codeOf(await closeSelection(started.id).expect(409))).toBe('RAFFLE_SELECTION_CLOSED');

        const finished = (await finish(started.id, 9_000_000, admin).expect(200)).body as RaffleBody;
        expect(finished).toEqual({
            ...inProgress,
            status: 'FINISHED',
            profit: 9_000_000,
            finishedAt: expect.any(String) as string,
            finishedBy: admin.id,
        });
        expect((await as(owner).get(raffles()).expect(200)).body).toEqual([finished]);
        expect(codeOf(await finish(started.id, 1).expect(409))).toBe('RAFFLE_FINISHED');
        expect(codeOf(await closeSelection(started.id).expect(409))).toBe('RAFFLE_FINISHED');
    });

    it('starts a raffle with other ticket books and price than the natillera', async () => {
        const started = (await start({ ...DATES, ticketBooks: 6, ticketPrice: 10_000 }).expect(201)).body as RaffleBody;

        expect(started).toEqual(
            expect.objectContaining({
                ticketBooks: 6,
                ticketPrice: 10_000,
                collected: 6_000_000,
                ticketsPerClient: 200,
            }),
        );
    });

    it('gives one ticket less to the clients chosen when the tickets do not split evenly', async () => {
        const body = { ...DATES, ticketBooks: 1 };
        expect((await start(body).expect(400)).body).toEqual(
            expect.objectContaining({ message: expect.stringContaining('Choose exactly 2') as string }),
        );
        await start({ ...body, shortClientIds: [ana] }).expect(400);
        await start({ ...body, shortClientIds: [ana, 'stranger'] }).expect(400);

        const started = (await start({ ...body, shortClientIds: [carla, ana] }).expect(201)).body as RaffleBody;

        expect(started).toEqual(expect.objectContaining({ clients: 3, ticketsPerClient: 34, homogeneous: false }));
        expect([...started.shortClientIds].sort()).toEqual([ana, carla].sort());
    });

    it('gives a raffle with its participants, ordered by name, as they were when it started', async () => {
        const { id } = (await start({ ...DATES, ticketBooks: 1, shortClientIds: [beto, carla] }).expect(201))
            .body as RaffleBody;
        const dora = await app.createClient(owner, 'Dora');
        await app.sql('INSERT INTO natillera_clients (natillera_id, client_id) VALUES ($1, $2)', [natilleraId, dora]);

        const detail = (
            await as(owner)
                .get(raffles(`/${id}`))
                .expect(200)
        ).body as RaffleDetailBody;

        expect(detail).toEqual(expect.objectContaining({ id, status: 'SELECTING_NUMBERS', ticketsPerClient: 34 }));
        expect(detail.participants).toEqual([
            { clientId: ana, name: 'Ana', holder: null, tickets: 34 },
            { clientId: beto, name: 'Beto', holder: null, tickets: 33 },
            { clientId: carla, name: 'Carla', holder: null, tickets: 33 },
        ]);
    });

    it('keeps each number of each ticket book once, from 00 to 99, for a client of the raffle', async () => {
        const { id } = (await start().expect(201)).body as RaffleBody;
        const eva = await app.createClient(owner, 'Eva');
        const assign = (book: number, number: number, clientId: string) =>
            app.sql('INSERT INTO raffle_tickets (raffle_id, book, number, client_id) VALUES ($1, $2, $3, $4)', [
                id,
                book,
                number,
                clientId,
            ]);

        await assign(1, 0, ana);
        await assign(9, 99, beto);

        await expect(assign(1, 0, beto)).rejects.toThrow('PK_raffle_tickets');
        await expect(assign(1, 100, ana)).rejects.toThrow('CHK_raffle_tickets_number');
        await expect(assign(0, 5, ana)).rejects.toThrow('CHK_raffle_tickets_book');
        await expect(assign(1, 1, eva)).rejects.toThrow('FK_raffle_tickets_participant');
        expect(
            (
                await as(owner)
                    .get(raffles(`/${id}`))
                    .expect(200)
            ).body,
        ).toEqual(expect.objectContaining({ assignedTickets: 2 }));
    });

    it.each([
        ['a draw date before the start date', { ...DATES, drawDate: '2026-02-28' }],
        ['a date that does not exist', { ...DATES, startDate: '2026-02-30' }],
        ['no draw date', { startDate: DATES.startDate }],
        ['no ticket books', { ...DATES, ticketBooks: 0 }],
        ['a price that is not a number', { ...DATES, ticketPrice: '20000' }],
        ['clients with one less that are not a list', { ...DATES, shortClientIds: 'ana' }],
    ])('rejects a raffle with %s', async (_case, body) => {
        await start(body).expect(400);
        expect((await as(owner).get(raffles()).expect(200)).body).toEqual([]);
    });

    it('rejects a profit below 0 or above what the raffle collects', async () => {
        const id = await startInProgress();

        await finish(id, -1).expect(400);
        await finish(id, 18_000_001).expect(400);
        await finish(id, undefined).expect(400);
        await finish(id, 18_000_000).expect(200);
    });

    it('keeps one open raffle at a time, selecting numbers or in progress, and lists the latest first', async () => {
        const first = (await start().expect(201)).body as RaffleBody;
        const april = { startDate: '2026-04-01', drawDate: '2026-04-25' };
        expect(codeOf(await start(april).expect(409))).toBe('RAFFLE_IN_PROGRESS');

        await assignNumbers(first.id);
        await closeSelection(first.id).expect(200);
        expect(codeOf(await start(april).expect(409))).toBe('RAFFLE_IN_PROGRESS');

        await finish(first.id, 9_000_000).expect(200);
        const second = (await start(april).expect(201)).body as RaffleBody;

        const list = (await as(owner).get(raffles()).expect(200)).body as RaffleBody[];
        expect(list.map(({ id, assignedTickets }) => [id, assignedTickets])).toEqual([
            [second.id, 0],
            [first.id, 900],
        ]);
    });

    it('starts only one of two raffles started at the same time', async () => {
        const responses = await Promise.all([start(), start({ startDate: '2026-03-02', drawDate: '2026-03-29' })]);

        expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
        expect((await as(owner).get(raffles()).expect(200)).body).toHaveLength(1);
    });

    it('closes the selection of a raffle only once when it is closed twice at the same time', async () => {
        const { id } = (await start().expect(201)).body as RaffleBody;
        await assignNumbers(id);

        const responses = await Promise.all([closeSelection(id), closeSelection(id)]);

        expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    });

    it('does not finish the natillera while one of its raffles is open', async () => {
        const { id } = (await start().expect(201)).body as RaffleBody;
        const blocked = async () => codeOf(await as(owner).post('/api/natilleras/2026/finish').expect(409));

        expect(await blocked()).toBe('RAFFLE_IN_PROGRESS');
        await assignNumbers(id);
        await closeSelection(id).expect(200);
        expect(await blocked()).toBe('RAFFLE_IN_PROGRESS');

        await finish(id, 9_000_000).expect(200);
        await as(owner).post('/api/natilleras/2026/finish').expect(200);
        expect(codeOf(await start().expect(409))).toBe('NATILLERA_FINISHED');
        expect((await as(owner).get(raffles()).expect(200)).body).toHaveLength(1);
    });

    it('answers 404 for a natillera or a raffle that does not exist', async () => {
        await as(owner).get(raffles('', 'missing')).expect(404);
        await as(owner).post(raffles('', 'missing'), DATES).expect(404);
        await as(owner).get(raffles('/missing')).expect(404);
        await closeSelection('missing').expect(404);
        await finish('missing', 0).expect(404);

        const { id: other } = await app.createNatillera(owner, 2025, [ana], 'FINISHED');
        const { id } = (await start().expect(201)).body as RaffleBody;
        await as(owner)
            .get(raffles(`/${id}`, other))
            .expect(404);
        await as(owner)
            .post(raffles(`/${id}/close-selection`, other))
            .expect(404);
        await as(owner)
            .post(raffles(`/${id}/finish`, other), { profit: 0 })
            .expect(404);
    });

    describe('natillera-raffles lock', () => {
        const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

        /** Holds the lock of the natillera, runs the request and, while the request waits, the change. */
        async function whileLocked(request: () => Promise<Response>, change: () => Promise<unknown>) {
            const lock = app.nest.get<symbol, LockRepository>(LOCK_REPOSITORY, { strict: false });
            let pending!: Promise<Response>;
            await lock.runExclusive(natilleraRafflesLockKey(natilleraId), async () => {
                pending = request();
                const settled = await Promise.race([pending.then(() => true), wait(500).then(() => false)]);
                expect(settled).toBe(false);
                await change();
            });
            return pending;
        }

        it('reads the natillera only once it holds the lock when starting a raffle', async () => {
            const response = await whileLocked(
                () => start().then((r) => r),
                () => app.sql("UPDATE natilleras SET status = 'FINISHED' WHERE id = $1", [natilleraId]),
            );

            expect(response.status).toBe(409);
            expect(codeOf(response)).toBe('NATILLERA_FINISHED');
        });

        it('looks for open raffles only once it holds the lock when finishing the natillera', async () => {
            const response = await whileLocked(
                () =>
                    as(owner)
                        .post('/api/natilleras/2026/finish')
                        .then((r) => r),
                () =>
                    app.sql(
                        `INSERT INTO raffles (id, natillera_id, start_date, draw_date, status, ticket_books,
                            ticket_price, tickets_per_client, homogeneous, created_at, created_by)
                         VALUES ('raffle-e2e', $1, '2026-03-01', '2026-03-28', 'SELECTING_NUMBERS', 9, 20000, 300,
                            true, now(), $2)`,
                        [natilleraId, owner.id],
                    ),
            );

            expect(response.status).toBe(409);
            expect(codeOf(response)).toBe('RAFFLE_IN_PROGRESS');
        });
    });
});
