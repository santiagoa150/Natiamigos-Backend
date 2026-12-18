import { E2eApp } from './support/e2e-app';

describe('Health (e2e)', () => {
    let app: E2eApp;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    afterAll(async () => {
        await app.close();
    });

    it('answers that the API and its database are up, without an API key or a token', async () => {
        const response = await app.http().get('/api/health').expect(200);

        expect(response.body).toEqual({ status: 'ok', database: 'up' });
    });

    it('sends the security headers', async () => {
        const response = await app.http().get('/api/health');

        expect(response.headers['x-content-type-options']).toBe('nosniff');
        expect(response.headers['strict-transport-security']).toEqual(expect.any(String));
        expect(response.headers['x-powered-by']).toBeUndefined();
    });

    it('lists the health check in the Swagger document', async () => {
        const response = await app.http().get('/doc-json').expect(200);

        expect(Object.keys((response.body as { paths: Record<string, unknown> }).paths)).toContain('/api/health');
    });
});
