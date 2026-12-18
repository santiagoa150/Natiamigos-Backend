import { E2E_PASSWORD, E2eApp } from './support/e2e-app';

describe('Login rate limit (e2e)', () => {
    let app: E2eApp;

    beforeAll(async () => {
        app = await E2eApp.start();
        await app.reset();
    });

    afterAll(async () => {
        await app.close();
    });

    it('allows 5 login attempts per minute, even invalid ones, and then answers 429', async () => {
        const { email } = await app.createUser('OWNER');

        const invalid = await app.http().post('/api/auth/login').send({ email }).expect(400);
        expect((invalid.body as { message: string }).message).toContain('password');
        const statuses: number[] = [];
        for (let attempt = 0; attempt < 5; attempt++) {
            const response = await app.http().post('/api/auth/login').send({ email, password: 'Wrong-pass1!' });
            statuses.push(response.status);
        }

        expect(statuses).toEqual([401, 401, 401, 401, 429]);
        const blocked = await app.http().post('/api/auth/login').send({ email, password: E2E_PASSWORD }).expect(429);
        expect(blocked.body).toEqual(expect.objectContaining({ success: false, statusCode: 429 }));
    });

    it('does not limit the other endpoints', async () => {
        for (let attempt = 0; attempt < 6; attempt++) {
            await app.http().post('/api/auth/refresh-token').expect(401);
        }
    });
});
