import { E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

describe('Modules and permissions (e2e)', () => {
    let app: E2eApp;
    let admin: E2eUser;
    let owner: E2eUser;
    let client: E2eUser;

    beforeAll(async () => {
        app = await E2eApp.start();
        await app.reset();
        [admin, owner, client] = [
            await app.createUser('ADMIN'),
            await app.createUser('OWNER'),
            await app.createUser('CLIENT'),
        ];
    });

    afterAll(async () => {
        await app.close();
    });

    const modulesOf = async (user: E2eUser): Promise<{ name: string; isDefault: boolean }[]> =>
        (await app.http().get('/api/modules').auth(user.token, { type: 'bearer' }).expect(200)).body as {
            name: string;
            isDefault: boolean;
        }[];

    it('gives ADMIN and OWNER every module, starting on the natillera', async () => {
        for (const user of [admin, owner]) {
            const modules = await modulesOf(user);

            expect(modules.map(({ name }) => name)).toEqual([
                'NATILLERA',
                'CLIENTS',
                'CONSOLIDATED',
                'RAFFLES',
                'SAVINGS',
            ]);
            expect(modules.filter(({ isDefault }) => isDefault).map(({ name }) => name)).toEqual(['NATILLERA']);
        }
    });

    it('gives CLIENT only its savings', async () => {
        expect(await modulesOf(client)).toEqual([{ name: 'SAVINGS', icon: 'wallet', enabled: true, isDefault: true }]);
    });

    it('hides a disabled module and closes its endpoints', async () => {
        await app.sql("UPDATE system_modules SET enabled = false WHERE name = 'CONSOLIDATED'");
        try {
            expect((await modulesOf(owner)).map(({ name }) => name)).not.toContain('CONSOLIDATED');
            await app.http().get('/api/natilleras/any/contributions').auth(owner.token, { type: 'bearer' }).expect(403);
            await app.http().get('/api/natilleras').auth(owner.token, { type: 'bearer' }).expect(200);
        } finally {
            await app.sql("UPDATE system_modules SET enabled = true WHERE name = 'CONSOLIDATED'");
        }
    });

    it('rejects the token of a user that no longer exists', async () => {
        const removed = await app.createUser('OWNER');
        await app.sql('DELETE FROM users WHERE id = $1', [removed.id]);

        await app.http().get('/api/modules').auth(removed.token, { type: 'bearer' }).expect(401);
    });

    it.each([
        ['GET', '/api/natilleras'],
        ['POST', '/api/natilleras'],
        ['GET', '/api/clients'],
        ['POST', '/api/clients'],
        ['GET', '/api/clients/any'],
        ['GET', '/api/natilleras/any/contributions'],
        ['GET', '/api/natilleras/any/contributions/any'],
        ['PUT', '/api/natilleras/any/contributions/any/1'],
        ['GET', '/api/users/unlinked'],
        ['PUT', '/api/clients/any/user'],
        ['DELETE', '/api/clients/any/user'],
        ['GET', '/api/natilleras/any/raffles'],
        ['POST', '/api/natilleras/any/raffles'],
        ['GET', '/api/natilleras/any/raffles/any'],
        ['POST', '/api/natilleras/any/raffles/any/close-selection'],
        ['POST', '/api/natilleras/any/raffles/any/finish'],
    ])('forbids CLIENT to %s %s', async (method, path) => {
        const response = await app
            .http()
            [method.toLowerCase() as 'get' | 'post' | 'put' | 'delete'](path)
            .auth(client.token, { type: 'bearer' })
            .send({});

        expect(response.status).toBe(403);
    });

    it('lets CLIENT read its own contributions only', async () => {
        const response = await app.http().get('/api/me/contributions').auth(client.token, { type: 'bearer' });

        expect(response.status).toBe(404);
        expect((response.body as { code: string }).code).toBe('USER_WITHOUT_CLIENT');
    });
});
