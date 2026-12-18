import { Body, Controller, Get, HttpStatus, Post } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { IsInt } from 'class-validator';
import request from 'supertest';
import type { App } from 'supertest/types';
import { Exception } from '@shared/domain/error/exception';
import { configureApp } from './app.setup';

class EchoRequest {
    @IsInt()
    value!: number;
}

@Controller('probe')
class ProbeController {
    @Get('cookies')
    public cookies(): string {
        return 'ok';
    }

    @Get('failure')
    public failure(): never {
        throw new Exception('Probe failed.', HttpStatus.CONFLICT, undefined, 'PROBE');
    }

    @Post('echo')
    public echo(@Body() body: EchoRequest): { value: number; isEchoRequest: boolean } {
        return { value: body.value, isEchoRequest: body instanceof EchoRequest };
    }
}

describe('configureApp', () => {
    let app: INestApplication;
    let server: App;

    beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
            imports: [
                ConfigModule.forRoot({
                    ignoreEnvFile: true,
                    load: [
                        () => ({
                            CORS_ORIGIN: 'http://one.test, http://two.test',
                            APP_GLOBAL_PREFIX: '/api',
                            SWAGGER_TITLE: 'Probe API',
                            SWAGGER_PATH: '/doc',
                        }),
                    ],
                }),
            ],
            controllers: [ProbeController],
        }).compile();
        app = moduleRef.createNestApplication({ logger: false });
        configureApp(app);
        await app.init();
        server = app.getHttpServer() as App;
    });

    afterAll(async () => {
        await app.close();
    });

    it('serves the API under the global prefix', async () => {
        await request(server).get('/api/probe/cookies').expect(200, 'ok');
        await request(server).get('/probe/cookies').expect(404);
    });

    it('allows each configured origin with credentials', async () => {
        const response = await request(server).get('/api/probe/cookies').set('Origin', 'http://two.test');

        expect(response.headers['access-control-allow-origin']).toBe('http://two.test');
        expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('answers errors in the format of the API', async () => {
        const response = await request(server).get('/api/probe/failure').expect(409);

        expect(response.body).toEqual(
            expect.objectContaining({ success: false, message: 'Probe failed.', statusCode: 409, code: 'PROBE' }),
        );
    });

    it('validates and transforms request bodies', async () => {
        await request(server).post('/api/probe/echo').send({ value: 'x' }).expect(400);
        await request(server).post('/api/probe/echo').send({ value: 3 }).expect(201, { value: 3, isEchoRequest: true });
    });

    it('serves the Swagger document with the configured title', async () => {
        const response = await request(server).get('/doc-json').expect(200);

        expect((response.body as { info: { title: string } }).info.title).toBe('Probe API');
    });
});
