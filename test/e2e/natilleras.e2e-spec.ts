import { E2E_TERMS, E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

interface NatilleraBody {
    id: string;
    year: number;
    status: string;
    clientIds: string[];
}

describe('Natilleras (e2e)', () => {
    let app: E2eApp;
    let owner: E2eUser;
    let ana: string;
    let beto: string;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    beforeEach(async () => {
        await app.reset();
        owner = await app.createUser('OWNER');
        ana = await app.createClient(owner, 'Ana');
        beto = await app.createClient(owner, 'Beto');
    });

    afterAll(async () => {
        await app.close();
    });

    const as = (user: E2eUser) => ({
        get: (path: string) => app.http().get(path).auth(user.token, { type: 'bearer' }),
        post: (path: string, body: object = {}) =>
            app.http().post(path).auth(user.token, { type: 'bearer' }).send(body),
        put: (path: string) => app.http().put(path).auth(user.token, { type: 'bearer' }),
        delete: (path: string) => app.http().delete(path).auth(user.token, { type: 'bearer' }),
    });

    it('creates an active natillera with its terms and clients, and lists the natilleras by year', async () => {
        const created = await as(owner)
            .post('/api/natilleras', { year: 2026, clientIds: [ana, beto, ana], ...E2E_TERMS })
            .expect(201);

        expect(created.body).toEqual({
            id: expect.any(String) as string,
            year: 2026,
            status: 'ACTIVE',
            clientIds: [ana, beto],
            ...E2E_TERMS,
        });
        await app.createNatillera(owner, 2024, [ana], 'FINISHED');
        const list = await as(owner).get('/api/natilleras').expect(200);
        expect((list.body as NatilleraBody[]).map(({ year }) => year)).toEqual([2026, 2024]);
    });

    it.each([
        ['a year out of range', { year: 1999 }],
        ['no clients', { clientIds: [] }],
        ['clients that are not a list', { clientIds: 'all' }],
        ['a negative fee', { managementFee: -1 }],
        ['an interest with 3 decimals', { loanInterestPercentage: 1.234 }],
        ['more clients than the limit', { clientLimit: 1 }],
        ['no ticket books per raffle', { ticketBooksPerRaffle: 0 }],
        ['a ticket price that is missing', { ticketPrice: undefined }],
        ['an unknown status', { status: 'PAUSED' }],
    ])('rejects %s', async (_case, change) => {
        await as(owner)
            .post('/api/natilleras', { year: 2026, clientIds: [ana, beto], ...E2E_TERMS, ...change })
            .expect(400);
    });

    it('rejects clients that do not exist', async () => {
        const response = await as(owner)
            .post('/api/natilleras', { year: 2026, clientIds: [ana, 'missing'], ...E2E_TERMS })
            .expect(400);

        expect((response.body as { message: string }).message).toContain('missing');
    });

    it('allows one natillera per year and one active natillera at a time', async () => {
        await app.createNatillera(owner, 2026, [ana]);

        await as(owner)
            .post('/api/natilleras', { year: 2026, clientIds: [ana], status: 'FINISHED', ...E2E_TERMS })
            .expect(409);
        await as(owner)
            .post('/api/natilleras', { year: 2027, clientIds: [ana], ...E2E_TERMS })
            .expect(409);
        await as(owner)
            .post('/api/natilleras', { year: 2025, clientIds: [ana], status: 'FINISHED', ...E2E_TERMS })
            .expect(201);
    });

    it('finishes a natillera once, which frees the way for the next active one', async () => {
        await app.createNatillera(owner, 2026, [ana]);

        expect((await as(owner).post('/api/natilleras/2026/finish').expect(200)).body).toEqual(
            expect.objectContaining({ status: 'FINISHED' }),
        );
        await as(owner).post('/api/natilleras/2026/finish').expect(409);
        await as(owner).post('/api/natilleras/2030/finish').expect(404);
        await as(owner).post('/api/natilleras/abc/finish').expect(400);
        await app.createNatillera(owner, 2027, [ana]);
    });

    it('adds clients to the active natillera up to its limit, and removes them', async () => {
        await app.createNatillera(owner, 2026, [ana]);
        const carla = await app.createClient(owner, 'Carla');
        await app.sql('UPDATE natilleras SET client_limit = 2');

        expect(
            ((await as(owner).put(`/api/natilleras/active/clients/${beto}`).expect(200)).body as NatilleraBody)
                .clientIds,
        ).toEqual([ana, beto]);
        await as(owner).put(`/api/natilleras/active/clients/${beto}`).expect(200);
        await as(owner).put(`/api/natilleras/active/clients/${carla}`).expect(409);
        await as(owner).put('/api/natilleras/active/clients/missing').expect(404);

        expect(
            ((await as(owner).delete(`/api/natilleras/active/clients/${beto}`).expect(200)).body as NatilleraBody)
                .clientIds,
        ).toEqual([ana]);
        await as(owner).delete(`/api/natilleras/active/clients/${beto}`).expect(200);
        await as(owner).delete(`/api/natilleras/active/clients/${ana}`).expect(409);
    });

    it('does not remove a client that already contributed', async () => {
        const { id } = await app.createNatillera(owner, 2026, [ana, beto]);
        await as(owner).put(`/api/natilleras/${id}/contributions/${beto}/1`).send({ amount: 1000 }).expect(200);

        const response = await as(owner).delete(`/api/natilleras/active/clients/${beto}`).expect(409);

        expect((response.body as { code: string }).code).toBe('CLIENT_HAS_CONTRIBUTIONS');
    });

    it('cannot change clients without an active natillera', async () => {
        await as(owner).put(`/api/natilleras/active/clients/${ana}`).expect(409);
        await as(owner).delete(`/api/natilleras/active/clients/${ana}`).expect(409);
    });
});
