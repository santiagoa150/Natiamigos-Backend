import { E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

interface UserBody {
    id: string;
    name: string;
    email: string;
}

interface ClientBody {
    id: string;
    user: UserBody | null;
}

describe('Users of the clients (e2e)', () => {
    let app: E2eApp;
    let owner: E2eUser;
    let member: E2eUser;
    let client: string;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    beforeEach(async () => {
        await app.reset();
        owner = await app.createUser('OWNER');
        member = await app.createUser('CLIENT');
        client = await app.createClient(owner, 'Ana');
    });

    afterAll(async () => {
        await app.close();
    });

    const as = (user: E2eUser) => ({
        link: (clientId: string, userId: string) =>
            app.http().put(`/api/clients/${clientId}/user`).auth(user.token, { type: 'bearer' }).send({ userId }),
        unlink: (clientId: string) =>
            app.http().delete(`/api/clients/${clientId}/user`).auth(user.token, { type: 'bearer' }),
        get: (path: string, query: Record<string, string> = {}) =>
            app.http().get(path).query(query).auth(user.token, { type: 'bearer' }),
    });
    const emails = (response: { body: unknown }): string[] => (response.body as UserBody[]).map(({ email }) => email);

    it('links a user to a client, shows it with the client and lets the user see its contributions', async () => {
        const linked = await as(owner).link(client, member.id).expect(200);
        const user = { id: member.id, name: expect.stringContaining('E2E CLIENT') as string, email: member.email };

        expect(linked.body).toEqual(user);
        expect(((await as(owner).get(`/api/clients/${client}`).expect(200)).body as ClientBody).user).toEqual(user);
        const page = await as(owner).get('/api/clients').expect(200);
        expect((page.body as { items: ClientBody[] }).items.map((each) => each.user?.id ?? null)).toEqual([member.id]);

        const statement = await as(member).get('/api/me/contributions');
        expect((statement.body as { code: string }).code).toBe('NO_ACTIVE_NATILLERA');
    });

    it('links them again without changes, and unlinks them', async () => {
        await as(owner).link(client, member.id).expect(200);
        await as(owner).link(client, member.id).expect(200);

        await as(owner).unlink(client).expect(204);
        await as(owner).unlink(client).expect(204);

        expect(((await as(owner).get(`/api/clients/${client}`).expect(200)).body as ClientBody).user).toBeNull();
        const statement = await as(member).get('/api/me/contributions').expect(404);
        expect((statement.body as { code: string }).code).toBe('USER_WITHOUT_CLIENT');
    });

    it('keeps one user per client and one client per user', async () => {
        const other = await app.createClient(owner, 'Beto');
        const otherUser = await app.createUser('CLIENT');
        await as(owner).link(client, member.id).expect(200);

        const userTaken = await as(owner).link(other, member.id).expect(409);
        expect((userTaken.body as { code: string }).code).toBe('USER_ALREADY_LINKED');
        const clientTaken = await as(owner).link(client, otherUser.id).expect(409);
        expect((clientTaken.body as { code: string }).code).toBe('CLIENT_ALREADY_LINKED');
    });

    it('lets only one of two simultaneous links of a client win', async () => {
        const otherUser = await app.createUser('CLIENT');

        const statuses = (
            await Promise.all([as(owner).link(client, member.id), as(owner).link(client, otherUser.id)])
        ).map(({ status }) => status);

        expect(statuses.sort()).toEqual([200, 409]);
        const [{ count }] = await app.sql<{ count: string }>('SELECT count(*) FROM users WHERE client_id = $1', [
            client,
        ]);
        expect(count).toBe('1');
    });

    it('rejects unknown clients and users', async () => {
        await as(owner).link('missing', member.id).expect(404);
        await as(owner).link(client, 'missing').expect(404);
        await as(owner).link(client, '').expect(400);
        await as(owner).unlink('missing').expect(404);
    });

    it('lists the unlinked users by name or email, up to 10', async () => {
        await as(owner).link(client, member.id).expect(200);
        const others = [];
        for (let index = 0; index < 11; index += 1) {
            others.push(await app.createUser('CLIENT'));
        }

        const all = await as(owner).get('/api/users/unlinked').expect(200);
        expect(all.body).toHaveLength(10);
        expect(emails(all)).not.toContain(member.email);
        expect(Object.keys((all.body as UserBody[])[0]).sort()).toEqual(['email', 'id', 'name']);

        expect(emails(await as(owner).get('/api/users/unlinked', { search: owner.email.toUpperCase() }))).toEqual([
            owner.email,
        ]);
        expect(emails(await as(owner).get('/api/users/unlinked', { search: 'e2e owner' }))).toEqual([owner.email]);
        await as(owner)
            .get('/api/users/unlinked', { search: 'x'.repeat(101) })
            .expect(400);
    });

    it('lets an ADMIN link users too', async () => {
        const admin = await app.createUser('ADMIN');

        await as(admin).link(client, member.id).expect(200);
        await as(admin).unlink(client).expect(204);
    });
});
