import { E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

describe('Contributions (e2e)', () => {
    let app: E2eApp;
    let owner: E2eUser;
    let ana: string;
    let beto: string;
    let natilleraId: string;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    beforeEach(async () => {
        await app.reset();
        owner = await app.createUser('OWNER');
        ana = await app.createClient(owner, 'Ana', '3001234567');
        beto = await app.createClient(owner, 'Beto');
        ({ id: natilleraId } = await app.createNatillera(owner, 2026, [ana, beto]));
    });

    afterAll(async () => {
        await app.close();
    });

    const contributions = (path = '') => `/api/natilleras/${natilleraId}/contributions${path}`;
    const record = (clientId: string, month: number | string, amount: unknown) =>
        app
            .http()
            .put(contributions(`/${clientId}/${month}`))
            .auth(owner.token, { type: 'bearer' })
            .send({ amount });

    it('records and replaces the contribution of a month', async () => {
        await record(ana, 1, 50_000).expect(200, { natilleraId, clientId: ana, month: 1, amount: 50_000 });
        await record(ana, 1, 60_000).expect(200);

        expect(await app.sql('SELECT month, amount FROM contributions')).toEqual([{ month: 1, amount: 60_000 }]);
    });

    it.each([
        ['month 0', 0, 1000],
        ['month 12', 12, 1000],
        ['an amount of 0', 1, 0],
        ['a decimal amount', 1, 10.5],
        ['an amount as text', 1, '1000'],
    ])('rejects %s', async (_case, month, amount) => {
        await record(ana, month, amount).expect(400);
    });

    it('rejects a month that is not a number', async () => {
        await record(ana, 'march', 1000).expect(400);
    });

    it('rejects a client that does not take part and a natillera that does not exist', async () => {
        await record('missing', 1, 1000).expect(409);
        await app
            .http()
            .put('/api/natilleras/missing/contributions/x/1')
            .auth(owner.token, { type: 'bearer' })
            .send({ amount: 1000 })
            .expect(404);
    });

    it('locks the contributions of a finished natillera', async () => {
        await record(ana, 1, 1000).expect(200);
        await app.http().post('/api/natilleras/2026/finish').auth(owner.token, { type: 'bearer' }).expect(200);

        await record(ana, 2, 1000).expect(409);
        await app
            .http()
            .delete(contributions(`/${ana}/1`))
            .auth(owner.token, { type: 'bearer' })
            .expect(409);
    });

    it('gives the consolidated of every client by month', async () => {
        await record(beto, 2, 20_000).expect(200);
        await record(beto, 1, 10_000).expect(200);

        await app
            .http()
            .get(contributions())
            .auth(owner.token, { type: 'bearer' })
            .expect(200, {
                natilleraId,
                clients: [
                    { id: ana, name: 'Ana', phone: '3001234567', contributions: [] },
                    {
                        id: beto,
                        name: 'Beto',
                        phone: null,
                        contributions: [
                            { month: 1, amount: 10_000 },
                            { month: 2, amount: 20_000 },
                        ],
                    },
                ],
            });
        await app.http().get('/api/natilleras/missing/contributions').auth(owner.token, { type: 'bearer' }).expect(404);
    });

    it('gives the statement of a client, and deletes its contributions', async () => {
        await record(ana, 3, 30_000).expect(200);
        const statement = () =>
            app
                .http()
                .get(contributions(`/${ana}`))
                .auth(owner.token, { type: 'bearer' });

        await statement().expect(200, {
            natillera: { id: natilleraId, year: 2026, status: 'ACTIVE', minimumMonthlyContribution: 50_000 },
            client: { id: ana, name: 'Ana', phone: '3001234567' },
            contributions: [{ month: 3, amount: 30_000 }],
        });
        await app
            .http()
            .delete(contributions(`/${ana}/3`))
            .auth(owner.token, { type: 'bearer' })
            .expect(204);
        expect((await statement().expect(200)).body).toEqual(expect.objectContaining({ contributions: [] }));

        const outsider = await app.createClient(owner, 'Carla');
        const response = await app
            .http()
            .get(contributions(`/${outsider}`))
            .auth(owner.token, { type: 'bearer' })
            .expect(404);
        expect((response.body as { code: string }).code).toBe('CLIENT_NOT_IN_NATILLERA');
    });

    describe('own statement (me/contributions)', () => {
        const mine = (user: E2eUser) => app.http().get('/api/me/contributions').auth(user.token, { type: 'bearer' });

        it('gives a client user the statement of its client in the active natillera', async () => {
            await record(ana, 1, 50_000).expect(200);
            const user = await app.createUser('CLIENT', ana);

            expect((await mine(user).expect(200)).body).toEqual(
                expect.objectContaining({
                    client: { id: ana, name: 'Ana', phone: '3001234567' },
                    contributions: [{ month: 1, amount: 50_000 }],
                }),
            );
        });

        it.each<[string, () => Promise<E2eUser>, string]>([
            ['is not linked to a client', () => app.createUser('CLIENT'), 'USER_WITHOUT_CLIENT'],
            [
                'has a client outside the active natillera',
                async () => app.createUser('CLIENT', await app.createClient(owner, 'Carla')),
                'CLIENT_NOT_IN_NATILLERA',
            ],
            [
                'has no active natillera',
                async () => {
                    await app
                        .http()
                        .post('/api/natilleras/2026/finish')
                        .auth(owner.token, { type: 'bearer' })
                        .expect(200);
                    return app.createUser('CLIENT', ana);
                },
                'NO_ACTIVE_NATILLERA',
            ],
        ])('answers 404 with a code when the user %s', async (_case, createUser, code) => {
            const response = await mine(await createUser()).expect(404);

            expect((response.body as { code: string }).code).toBe(code);
        });
    });
});
