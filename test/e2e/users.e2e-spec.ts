import { E2E_API_KEY, E2E_PASSWORD, E2eApp } from './support/e2e-app';

describe('Users (e2e)', () => {
    let app: E2eApp;
    const body = { name: 'Ana', email: 'ana@e2e.test', password: E2E_PASSWORD, role: 'OWNER' };

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    beforeEach(async () => {
        await app.reset();
    });

    afterAll(async () => {
        await app.close();
    });

    it('registers a user with the API key, storing only the hash of its password', async () => {
        await app.http().post('/api/users').set('x-api-key', E2E_API_KEY).send(body).expect(201, { success: true });

        const [user] = await app.sql<{ password: string; status: string; role: string }>(
            'SELECT password, status, role FROM users WHERE email = $1',
            [body.email],
        );
        expect(user).toEqual({
            password: expect.stringMatching(/^\$argon2id\$/) as string,
            status: 'ACTIVE',
            role: 'OWNER',
        });
    });

    it.each([undefined, 'wrong-key'])('requires the API key (%p)', async (apiKey) => {
        const request = app.http().post('/api/users');
        if (apiKey) {
            request.set('x-api-key', apiKey);
        }

        await request.send(body).expect(401);
    });

    it('rejects an email already in use', async () => {
        await app.http().post('/api/users').set('x-api-key', E2E_API_KEY).send(body).expect(201);

        await app.http().post('/api/users').set('x-api-key', E2E_API_KEY).send(body).expect(409);
    });

    it.each([
        ['a weak password', { password: 'weak' }],
        ['an unknown role', { role: 'ROOT' }],
        ['an invalid email', { email: 'not-an-email' }],
        ['a missing name', { name: undefined }],
    ])('rejects %s', async (_case, change) => {
        await app
            .http()
            .post('/api/users')
            .set('x-api-key', E2E_API_KEY)
            .send({ ...body, ...change })
            .expect(400);
    });
});
