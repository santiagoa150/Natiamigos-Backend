import { E2E_TERMS, E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

interface ClientRef {
    id: string;
    name: string;
}

interface ClientBody extends ClientRef {
    holder: ClientRef | null;
    dependents?: ClientRef[];
}

describe('Client dependents (e2e)', () => {
    let app: E2eApp;
    let owner: E2eUser;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    beforeEach(async () => {
        await app.reset();
        owner = await app.createUser('OWNER');
    });

    afterAll(async () => {
        await app.close();
    });

    const auth = { type: 'bearer' } as const;
    const get = (path: string, query: Record<string, string | number> = {}) =>
        app.http().get(path).query(query).auth(owner.token, auth);
    const register = (body: object) => app.http().post('/api/clients').auth(owner.token, auth).send(body);
    const update = (id: string, body: object) =>
        app.http().put(`/api/clients/${id}`).auth(owner.token, auth).send(body);
    const dependOn = (id: string, name: string, holderId: string | null) => update(id, { name, holderId });
    const names = (response: { body: unknown }): string[] =>
        (response.body as { items: ClientBody[] }).items.map(({ name }) => name);
    const codeOf = (response: { body: unknown }): unknown => (response.body as { code?: string }).code;

    it('registers a dependent and gives each client with its holder and its dependents', async () => {
        const marta = await app.createClient(owner, 'Marta Ruiz');
        const created = await register({ name: 'Juan Ruiz', holderId: marta }).expect(201);
        const juan = (created.body as ClientBody).id;

        expect((created.body as ClientBody).holder).toEqual({ id: marta, name: 'Marta Ruiz' });
        expect((await get(`/api/clients/${juan}`).expect(200)).body).toEqual(
            expect.objectContaining({ holder: { id: marta, name: 'Marta Ruiz' }, dependents: [] }),
        );
        expect((await get(`/api/clients/${marta}`).expect(200)).body).toEqual(
            expect.objectContaining({ holder: null, dependents: [{ id: juan, name: 'Juan Ruiz' }] }),
        );
        expect(codeOf(await register({ name: 'Pedro', holderId: 'missing' }).expect(400))).toBe(
            'CLIENT_HOLDER_NOT_FOUND',
        );
        expect(codeOf(await register({ name: 'Pedro', holderId: juan }).expect(409))).toBe(
            'CLIENT_HOLDER_IS_DEPENDENT',
        );
        await register({ name: 'Pedro', holderId: 42 }).expect(400);
    });

    it('orders the clients by name, each dependent right below its holder', async () => {
        const zoe = await app.createClient(owner, 'Zoe');
        const marta = await app.createClient(owner, 'Marta');
        await app.createClient(owner, 'Beto');
        await app.createClient(owner, 'Ñata');
        await register({ name: 'Álvaro', holderId: zoe }).expect(201);
        await register({ name: 'Carla', holderId: marta }).expect(201);
        await register({ name: 'Ana', holderId: marta }).expect(201);

        expect(names(await get('/api/clients'))).toEqual(['Beto', 'Marta', 'Ana', 'Carla', 'Ñata', 'Zoe', 'Álvaro']);
        expect(names(await get('/api/clients', { page: 2, pageSize: 3 }))).toEqual(['Carla', 'Ñata', 'Zoe']);
        // A dependent whose holder does not match the search goes by its own name.
        expect(names(await get('/api/clients', { search: 'a' }))).toEqual(['Álvaro', 'Marta', 'Ana', 'Carla', 'Ñata']);
    });

    it('keeps each dependent below its holder in the clients of a natillera and in its consolidated', async () => {
        const zoe = await app.createClient(owner, 'Zoe');
        const beto = await app.createClient(owner, 'Beto');
        const ana = (await register({ name: 'Ana', holderId: zoe }).expect(201)).body as ClientBody;
        const { id } = await app.createNatillera(owner, 2026, [ana.id, beto, zoe]);

        expect(names(await get('/api/clients', { natilleraId: id }))).toEqual(['Beto', 'Zoe', 'Ana']);
        const consolidated = (await get(`/api/natilleras/${id}/contributions`).expect(200)).body as {
            clients: ClientBody[];
        };
        expect(consolidated.clients.map(({ name, holder }) => [name, holder?.name ?? null])).toEqual([
            ['Beto', null],
            ['Zoe', null],
            ['Ana', 'Zoe'],
        ]);
    });

    it('changes the holder of a client, and makes it depend on no one again', async () => {
        const marta = await app.createClient(owner, 'Marta');
        const juan = await app.createClient(owner, 'Juan', '3001234567');

        const changed = await dependOn(juan, 'Juan Ruiz', marta).expect(200);
        expect(changed.body).toEqual(
            expect.objectContaining({ name: 'Juan Ruiz', phone: null, holder: { id: marta, name: 'Marta' } }),
        );
        // Without holderId the holder is kept.
        await update(juan, { name: 'Juan R.' }).expect(200);
        expect(((await get(`/api/clients/${juan}`)).body as ClientBody).holder?.id).toBe(marta);

        await dependOn(juan, 'Juan', null).expect(200);
        expect(((await get(`/api/clients/${juan}`)).body as ClientBody).holder).toBeNull();
    });

    it('rejects a holder that breaks the rules between holders and dependents', async () => {
        const marta = await app.createClient(owner, 'Marta');
        const juan = await app.createClient(owner, 'Juan');
        const luz = await app.createClient(owner, 'Luz');
        await dependOn(juan, 'Juan', marta).expect(200);

        expect(codeOf(await dependOn(marta, 'Marta', marta).expect(400))).toBe('CLIENT_SELF_HOLDER');
        expect(codeOf(await dependOn(luz, 'Luz', juan).expect(409))).toBe('CLIENT_HOLDER_IS_DEPENDENT');
        expect(codeOf(await dependOn(marta, 'Marta', luz).expect(409))).toBe('CLIENT_HAS_DEPENDENTS');

        await app.createUser('CLIENT', luz);
        expect(codeOf(await dependOn(luz, 'Luz', marta).expect(409))).toBe('CLIENT_LINKED_TO_USER');

        const pedro = await app.createClient(owner, 'Pedro');
        await app.createNatillera(owner, 2025, [pedro], 'FINISHED');
        const response = await dependOn(pedro, 'Pedro', marta).expect(409);
        expect(codeOf(response)).toBe('CLIENT_HOLDER_NOT_IN_NATILLERAS');
        expect((response.body as { message: string }).message).toContain('2025');
        expect(((await get(`/api/clients/${pedro}`)).body as ClientBody).holder).toBeNull();
    });

    it('keeps a dependent in a natillera only together with its holder', async () => {
        const marta = await app.createClient(owner, 'Marta');
        const beto = await app.createClient(owner, 'Beto');
        const juan = (await register({ name: 'Juan', holderId: marta }).expect(201)).body as ClientBody;
        const post = app.http().post('/api/natilleras').auth(owner.token, auth);

        const orphan = await post.send({ year: 2026, clientIds: [juan.id, beto], ...E2E_TERMS }).expect(400);
        expect(codeOf(orphan)).toBe('NATILLERA_HOLDER_MISSING');

        await app.createNatillera(owner, 2026, [beto]);
        const join = (clientId: string) =>
            app.http().put(`/api/natilleras/active/clients/${clientId}`).auth(owner.token, auth);
        const leave = (clientId: string) =>
            app.http().delete(`/api/natilleras/active/clients/${clientId}`).auth(owner.token, auth);

        expect(codeOf(await join(juan.id).expect(409))).toBe('NATILLERA_HOLDER_MISSING');
        expect(codeOf(await register({ name: 'Sol', holderId: marta, joinActiveNatillera: true }).expect(409))).toBe(
            'NATILLERA_HOLDER_MISSING',
        );
        await join(marta).expect(200);
        await join(juan.id).expect(200);
        expect(codeOf(await leave(marta).expect(409))).toBe('NATILLERA_CLIENT_HAS_DEPENDENTS');
        await leave(juan.id).expect(200);
        await leave(marta).expect(200);
    });

    it('does not link a user to a dependent', async () => {
        const marta = await app.createClient(owner, 'Marta');
        const juan = (await register({ name: 'Juan', holderId: marta }).expect(201)).body as ClientBody;
        const user = await app.createUser('CLIENT');

        const response = await app
            .http()
            .put(`/api/clients/${juan.id}/user`)
            .auth(owner.token, auth)
            .send({ userId: user.id })
            .expect(409);

        expect(codeOf(response)).toBe('CLIENT_IS_DEPENDENT');
    });

    it("shows the holder's user the statements of its dependents in the active natillera", async () => {
        const marta = await app.createClient(owner, 'Marta');
        const luz = (await register({ name: 'Luz', holderId: marta }).expect(201)).body as ClientBody;
        const ana = (await register({ name: 'Ana', holderId: marta }).expect(201)).body as ClientBody;
        await register({ name: 'Sol', holderId: marta }).expect(201);
        const { id } = await app.createNatillera(owner, 2026, [marta, luz.id, ana.id]);
        await app
            .http()
            .put(`/api/natilleras/${id}/contributions/${luz.id}/1`)
            .auth(owner.token, auth)
            .send({ amount: 30_000 })
            .expect(200);
        const user = await app.createUser('CLIENT', marta);

        const mine = (await app.http().get('/api/me/contributions').auth(user.token, auth).expect(200)).body as {
            client: ClientBody;
            dependents: { client: ClientBody; contributions: { month: number; amount: number }[] }[];
        };

        expect(mine.client).toEqual(expect.objectContaining({ id: marta, holder: null }));
        expect(mine.dependents.map(({ client, contributions }) => [client.name, contributions.length])).toEqual([
            ['Ana', 0],
            ['Luz', 1],
        ]);
        expect(mine.dependents[1].client.holder).toEqual({ id: marta, name: 'Marta' });
    });

    it('keeps the database from storing a holder that is the client itself or does not exist', async () => {
        const marta = await app.createClient(owner, 'Marta');

        await expect(app.sql('UPDATE clients SET holder_id = id WHERE id = $1', [marta])).rejects.toThrow(
            /CHK_clients_holder_not_self/,
        );
        await expect(app.sql("UPDATE clients SET holder_id = 'missing' WHERE id = $1", [marta])).rejects.toThrow(
            /FK_clients_holder/,
        );
    });
});
