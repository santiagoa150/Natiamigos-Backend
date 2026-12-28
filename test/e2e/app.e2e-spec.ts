import { E2eApp } from './support/e2e-app';

describe('API (e2e)', () => {
    let app: E2eApp;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    afterAll(async () => {
        await app.close();
    });

    it('serves the Swagger document of every endpoint', async () => {
        const response = await app.http().get('/doc-json').expect(200);
        const paths = Object.keys((response.body as { paths: Record<string, unknown> }).paths);

        expect(paths).toEqual(
            expect.arrayContaining([
                '/api/auth/login',
                '/api/users',
                '/api/modules',
                '/api/natilleras',
                '/api/clients',
                '/api/clients/{clientId}/user',
                '/api/users/unlinked',
                '/api/natilleras/{natilleraId}/contributions',
                '/api/natilleras/{natilleraId}/raffles',
                '/api/natilleras/{natilleraId}/raffles/{raffleId}',
                '/api/natilleras/{natilleraId}/raffles/{raffleId}/close-selection',
                '/api/natilleras/{natilleraId}/raffles/{raffleId}/finish',
                '/api/me/contributions',
            ]),
        );
    });

    it('answers unknown routes with the error format of the API', async () => {
        const response = await app.http().get('/api/unknown').expect(404);

        expect(response.body).toEqual({
            success: false,
            timestamp: expect.any(String) as string,
            message: expect.stringContaining('/api/unknown') as string,
            statusCode: 404,
        });
    });

    it('gives every response a request id, keeping the one the caller sent', async () => {
        const generated = await app.http().get('/api/unknown');
        const forwarded = await app.http().get('/api/unknown').set('x-request-id', 'e2e-request');

        expect(generated.headers['x-request-id']).toEqual(expect.any(String));
        expect(forwarded.headers['x-request-id']).toBe('e2e-request');
    });

    it('allows the configured origin to call the API with credentials', async () => {
        const response = await app
            .http()
            .options('/api/auth/login')
            .set('Origin', 'http://localhost:4200')
            .set('Access-Control-Request-Method', 'POST');

        expect(response.headers['access-control-allow-origin']).toBe('http://localhost:4200');
        expect(response.headers['access-control-allow-credentials']).toBe('true');
    });
});
