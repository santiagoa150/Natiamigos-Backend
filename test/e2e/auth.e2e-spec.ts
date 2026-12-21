import { E2E_PASSWORD, E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

/** The Set-Cookie headers of a response. */
function cookiesOf(response: { headers: Record<string, unknown> }): string[] {
    return (response.headers['set-cookie'] as string[] | undefined) ?? [];
}

/** The refresh token cookie a response sets, as the Cookie header the browser sends back. */
function cookieOf(response: { headers: Record<string, unknown> }): string {
    return cookiesOf(response)[0].split(';')[0];
}

/** The access token of a login or refresh response. */
function accessTokenOf(response: { body: unknown }): string {
    return (response.body as { accessToken: string }).accessToken;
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

    const refresh = (cookie?: string) => {
        const call = app.http().post('/api/auth/refresh-token');
        return cookie ? call.set('Cookie', cookie) : call;
    };
    const modules = (accessToken: string) => app.http().get('/api/modules').auth(accessToken, { type: 'bearer' });

    it('logs in with a session cookie, replaced on every refresh, until logout ends the session', async () => {
        const login = await app.http().post('/api/auth/login').send({ email: owner.email, password: E2E_PASSWORD });

        expect(login.status).toBe(200);
        expect(cookiesOf(login)[0]).toMatch(/^natiamigos_rt=.+; Path=\/api\/auth; HttpOnly; SameSite=Strict$/);
        await modules(accessTokenOf(login)).expect(200);

        const refreshed = await refresh(cookieOf(login)).expect(200);
        const cookie = cookieOf(refreshed);
        expect(cookie).not.toBe(cookieOf(login));
        expect(cookiesOf(refreshed)[0]).toMatch(/; Path=\/api\/auth; HttpOnly; SameSite=Strict$/);
        await modules(accessTokenOf(refreshed)).expect(200);

        const logout = await app.http().post('/api/auth/logout').set('Cookie', cookie).expect(200, { success: true });
        expect(cookiesOf(logout)[0]).toMatch(/^natiamigos_rt=; Path=\/api\/auth; Expires=Thu, 01 Jan 1970/);
        await modules(accessTokenOf(refreshed)).expect(401);
        await modules(accessTokenOf(login)).expect(401);
        const rejected = await refresh(cookie).expect(401);
        expect(cookiesOf(rejected)[0]).toMatch(/^natiamigos_rt=;/);
    });

    it('keeps the cookie until the session expires when asked to remember, without extending it', async () => {
        const login = await app
            .http()
            .post('/api/auth/login')
            .send({ email: owner.email, password: E2E_PASSWORD, rememberMe: true })
            .expect(200);
        expect(cookiesOf(login)[0]).toMatch(/Max-Age=60480[0-9]|Max-Age=6047[0-9]{2}/);

        await app.sql("UPDATE auth_sessions SET expires_at = now() + interval '1 hour' WHERE revoked_at IS NULL");
        const refreshed = await refresh(cookieOf(login)).expect(200);

        expect(cookiesOf(refreshed)[0]).toMatch(/Max-Age=(3600|359[0-9]);/);
    });

    it('keeps only the hashes of the refresh tokens', async () => {
        const { cookie } = await app.startSession(owner);
        const token = cookie.split('=')[1];

        const rows = await app.sql<{ token_hash: string }>('SELECT token_hash FROM auth_sessions');

        expect(rows.length).toBeGreaterThan(0);
        expect(rows.map((row) => row.token_hash)).not.toContain(token);
        expect(rows.every((row) => /^[0-9a-f]{64}$/.test(row.token_hash))).toBe(true);
    });

    it('accepts the replaced refresh token for 30 seconds, leaving the cookie as it is', async () => {
        const { cookie } = await app.startSession(owner);
        const rotated = cookieOf(await refresh(cookie).expect(200));

        const again = await refresh(cookie).expect(200);

        expect(cookiesOf(again)).toEqual([]);
        await modules(accessTokenOf(again)).expect(200);
        await refresh(rotated).expect(200);
    });

    it('ends the session when a replaced refresh token is used after the grace period', async () => {
        const { cookie } = await app.startSession(owner);
        const refreshed = await refresh(cookie).expect(200);
        await app.sql(
            "UPDATE auth_sessions SET rotated_at = now() - interval '31 seconds' WHERE rotated_at IS NOT NULL",
        );

        await refresh(cookie).expect(401);

        await refresh(cookieOf(refreshed)).expect(401);
        await modules(accessTokenOf(refreshed)).expect(401);
    });

    it('ends the session when it expires, however much it was used', async () => {
        const { accessToken, cookie } = await app.startSession(owner);
        await app.sql("UPDATE auth_sessions SET expires_at = now() - interval '1 second' WHERE revoked_at IS NULL");

        await refresh(cookie).expect(401);
        await modules(accessToken).expect(401);
    });

    it('stops the access tokens of a user at once when it is deactivated', async () => {
        const user = await app.createUser('OWNER');
        const { cookie } = await app.startSession(user);
        await modules(user.token).expect(200);

        await app.sql("UPDATE users SET status = 'INACTIVE' WHERE id = $1", [user.id]);

        await modules(user.token).expect(401);
        await refresh(cookie).expect(401);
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

    it('rejects a refresh without cookie or with a forged one, and logs out without a cookie', async () => {
        await refresh().expect(401);
        await refresh('natiamigos_rt=forged').expect(401);
        await app.http().post('/api/auth/logout').expect(200, { success: true });
    });

    it('rejects calls without a valid access token', async () => {
        await app.http().get('/api/modules').expect(401);
        await modules('forged').expect(401);
        await app.http().get('/api/modules').set('Authorization', `Basic ${owner.token}`).expect(401);
    });
});
