import { E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

interface ClientBody {
    id: string;
    name: string;
    phone: string | null;
    user: { id: string; name: string; email: string } | null;
}

interface PageBody {
    items: ClientBody[];
    total: number;
    page: number;
    pageSize: number;
}

describe('Clients (e2e)', () => {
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

    const get = (path: string, query: Record<string, string | number> = {}) =>
        app.http().get(path).query(query).auth(owner.token, { type: 'bearer' });
    const post = (body: object) => app.http().post('/api/clients').auth(owner.token, { type: 'bearer' }).send(body);
    const names = (response: { body: unknown }): string[] => (response.body as PageBody).items.map(({ name }) => name);

    it('registers a client with a tidy name and phone, and reads it', async () => {
        const created = await post({ name: '  José   Gómez ', phone: '(300) 123-4567' }).expect(201);
        const client = created.body as ClientBody;

        expect(client).toEqual({
            id: expect.any(String) as string,
            name: 'José Gómez',
            phone: '3001234567',
            holder: null,
            user: null,
        });
        await get(`/api/clients/${client.id}`).expect(200, { ...client, dependents: [] });
        await get('/api/clients/missing').expect(404);
    });

    it.each([
        ['a short name', { name: 'J' }],
        ['a missing name', {}],
        ['a phone with letters', { name: 'José', phone: '300-abc' }],
    ])('rejects %s', async (_case, body) => {
        await post(body).expect(400);
    });

    it('updates a client, removing its phone', async () => {
        const id = await app.createClient(owner, 'José', '3001234567');

        await app
            .http()
            .put(`/api/clients/${id}`)
            .auth(owner.token, { type: 'bearer' })
            .send({ name: 'José María', phone: '' })
            .expect(200, {
                id,
                name: 'José María',
                phone: null,
                holder: null,
                user: null,
                dependents: [],
            });
        await app
            .http()
            .put('/api/clients/missing')
            .auth(owner.token, { type: 'bearer' })
            .send({ name: 'José' })
            .expect(404);
    });

    it('pages the clients by name, ignoring accents and case', async () => {
        for (const name of ['beto', 'Ángela', 'carla', 'Álvaro', 'Dora']) {
            await app.createClient(owner, name);
        }

        const first = await get('/api/clients', { page: 1, pageSize: 2 }).expect(200);
        const last = await get('/api/clients', { page: 3, pageSize: 2 }).expect(200);

        expect(names(first)).toEqual(['Álvaro', 'Ángela']);
        expect(first.body).toEqual(expect.objectContaining({ total: 5, page: 1, pageSize: 2 }));
        expect(names(last)).toEqual(['Dora']);
        await get('/api/clients', { pageSize: 101 }).expect(400);
        await get('/api/clients', { page: 0 }).expect(400);
    });

    it('searches by name without accents and by the digits of the phone', async () => {
        await app.createClient(owner, 'José Gómez', '3001234567');
        await app.createClient(owner, 'Josefina', '3109998877');
        await app.createClient(owner, 'Pedro 50% off', null);

        expect(names(await get('/api/clients', { search: 'jose' }))).toEqual(['José Gómez', 'Josefina']);
        expect(names(await get('/api/clients', { search: 'GOMEZ' }))).toEqual(['José Gómez']);
        expect(names(await get('/api/clients', { search: '999 88' }))).toEqual(['Josefina']);
        expect(names(await get('/api/clients', { search: '50%' }))).toEqual(['Pedro 50% off']);
        expect(names(await get('/api/clients', { search: '%' }))).toEqual(['Pedro 50% off']);
        await get('/api/clients', { search: 'x'.repeat(101) }).expect(400);
    });

    it('filters the clients of a natillera', async () => {
        const ana = await app.createClient(owner, 'Ana');
        await app.createClient(owner, 'Beto');
        const { id } = await app.createNatillera(owner, 2026, [ana]);

        expect(names(await get('/api/clients', { natilleraId: id }))).toEqual(['Ana']);
        await get('/api/clients', { natilleraId: 'missing' }).expect(404);
    });

    it('registers a client straight into the active natillera', async () => {
        const ana = await app.createClient(owner, 'Ana');
        const { id } = await app.createNatillera(owner, 2026, [ana]);

        const beto = (await post({ name: 'Beto', joinActiveNatillera: true }).expect(201)).body as ClientBody;

        expect(names(await get('/api/clients', { natilleraId: id }))).toEqual(['Ana', 'Beto']);
        expect(beto.name).toBe('Beto');
    });

    it('does not register a client that cannot join the active natillera', async () => {
        await post({ name: 'Beto', joinActiveNatillera: true }).expect(409);
        const ana = await app.createClient(owner, 'Ana');
        await app.createNatillera(owner, 2026, [ana]);
        await app.sql('UPDATE natilleras SET client_limit = 1');

        await post({ name: 'Carla', joinActiveNatillera: true }).expect(409);

        expect(names(await get('/api/clients'))).toEqual(['Ana']);
    });
});
