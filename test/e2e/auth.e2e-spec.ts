import { E2E_PASSWORD, E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

/** The Set-Cookie headers of a response. */
function cookiesOf(response: { headers: Record<string, unknown> }): string[] {
    return (response.headers['set-cookie'] as string[] | undefined) ?? [];
}

describe('Auth (e2e)', () => {
    let app: E2eApp;
    let owner: E2eUser;

    beforeAll(async () => {
        app = await E2eApp.start();
        await app.reset();
        owner = await app.createUser('OWNER');
    });

    afterAll(async () => {
        await app.close();
    });

    it('logs in with a session cookie that refreshes the access token, until logout', async () => {
        const login = await app.http().post('/api/auth/login').send({ email: owner.email, password: E2E_PASSWORD });

        expect(login.status).toBe(200);
        expect((login.body as { accessToken: string }).accessToken).toEqual(expect.any(String));
        const [cookie] = cookiesOf(login);
        expect(cookie).toMatch(/^natiamigos_rt=.+; Path=\/api\/auth; HttpOnly; SameSite=Strict$/);

        const modules = await app
            .http()
            .get('/api/modules')
            .auth((login.body as { accessToken: string }).accessToken, { type: 'bearer' });
        expect(modules.status).toBe(200);

        const refresh = await app
            .http()
            .post('/api/auth/refresh-token')
            .set('Cookie', cookie.split(';')[0])
            .expect(200);
        expect((refresh.body as { accessToken: string }).accessToken).toEqual(expect.any(String));

        const logout = await app.http().post('/api/auth/logout').expect(200, { success: true });
        expect(cookiesOf(logout)[0]).toMatch(/^natiamigos_rt=; Path=\/api\/auth; Expires=Thu, 01 Jan 1970/);
    });

    it('keeps the cookie for as long as the refresh token when asked to remember', async () => {
        const login = await app
            .http()
            .post('/api/auth/login')
            .send({ email: owner.email, password: E2E_PASSWORD, rememberMe: true })
            .expect(200);

        expect(cookiesOf(login)[0]).toContain('Max-Age=604800');
    });

    it('answers the same 401 for an unknown email and for a wrong password', async () => {
        const unknown = await app
            .http()
            .post('/api/auth/login')
            .send({ email: 'nobody@e2e.test', password: E2E_PASSWORD });
        const wrong = await app.http().post('/api/auth/login').send({ email: owner.email, password: 'Wrong-pass1!' });

        expect(unknown.status).toBe(401);
        expect(wrong.status).toBe(401);
        expect((unknown.body as { message: string }).message).toBe((wrong.body as { message: string }).message);
        expect(cookiesOf(wrong)).toEqual([]);
    });

    it('does not let an inactive user log in', async () => {
        const inactive = await app.createUser('OWNER');
        await app.sql("UPDATE users SET status = 'INACTIVE' WHERE id = $1", [inactive.id]);

        await app.http().post('/api/auth/login').send({ email: inactive.email, password: E2E_PASSWORD }).expect(403);
    });

    it('rejects a refresh without cookie or with a forged one', async () => {
        await app.http().post('/api/auth/refresh-token').expect(401);
        await app.http().post('/api/auth/refresh-token').set('Cookie', 'natiamigos_rt=forged').expect(401);
    });

    it('rejects calls without a valid access token', async () => {
        await app.http().get('/api/modules').expect(401);
        await app.http().get('/api/modules').auth('forged', { type: 'bearer' }).expect(401);
        await app.http().get('/api/modules').set('Authorization', `Basic ${owner.token}`).expect(401);
    });
});
