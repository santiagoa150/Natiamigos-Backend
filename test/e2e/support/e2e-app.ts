import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../app/src/app.module';
import { configureApp } from '../../../app/src/app.setup';
import { SessionApp } from '../../../app/src/context/auth/app/session.app';

/** The password every user created by the e2e tests has. */
export const E2E_PASSWORD = 'E2e-Passw0rd!';

/** The API key the e2e tests send to the endpoints that require it. */
export const E2E_API_KEY = process.env.API_KEY!;

/** The terms used to create natilleras in the e2e tests. */
export const E2E_TERMS = {
    managementFee: 10_000,
    minimumMonthlyContribution: 50_000,
    penaltyFreeDays: 5,
    latePenaltyPerWeek: 2_000,
    loanInterestPercentage: 2.5,
    clientLimit: 10,
    ticketBooksPerRaffle: 9,
    ticketPrice: 20_000,
};

/** A user created by the e2e tests, with an access token to call the API as that user. */
export interface E2eUser {
    readonly id: string;
    readonly email: string;
    readonly token: string;
}

/** The tables the e2e tests write to. Roles and modules are reference data from the migrations and stay. */
const TEST_DATA_TABLES = [
    'auth_sessions',
    'contributions',
    'raffle_tickets',
    'raffle_participants',
    'raffles',
    'natillera_clients',
    'natilleras',
    'clients',
    'users',
];

let userCount = 0;

/**
 * A running instance of the whole API (AppModule, configured like main.ts) on the e2e database.
 */
export class E2eApp {
    private constructor(private readonly _app: INestApplication) {}

    /** Starts the API. Each test file starts its own instance (and so its own login rate limit). */
    public static async start(): Promise<E2eApp> {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
        const app = moduleRef.createNestApplication({ logger: false });
        configureApp(app);
        await app.init();
        return new E2eApp(app);
    }

    /** The HTTP server, for supertest. */
    public get server(): App {
        return this._app.getHttpServer() as App;
    }

    /** A supertest agent on the API. */
    public http(): ReturnType<typeof request> {
        return request(this.server);
    }

    /** The application, to get providers from. */
    public get nest(): INestApplication {
        return this._app;
    }

    /** Runs SQL on the e2e database. */
    public async sql<T = unknown>(query: string, parameters: unknown[] = []): Promise<T[]> {
        return this._app.get(DataSource).query<T[]>(query, parameters);
    }

    /** Deletes everything the tests wrote, so each test starts from the reference data alone. */
    public async reset(): Promise<void> {
        await this.sql(`TRUNCATE ${TEST_DATA_TABLES.map((table) => `"${table}"`).join(', ')}`);
    }

    /**
     * Registers a user through the API (POST /users) and starts it a session without logging in, so the tests do not
     * run into the login rate limit.
     * @param role - The role of the user: ADMIN, OWNER or CLIENT.
     * @param clientId - The client the user is linked to, if any.
     */
    public async createUser(role: string, clientId: string | null = null): Promise<E2eUser> {
        userCount += 1;
        const email = `user${userCount}.${role.toLowerCase()}@e2e.test`;
        await this.http()
            .post('/api/users')
            .set('x-api-key', E2E_API_KEY)
            .send({ name: `E2E ${role} ${userCount}`, email, password: E2E_PASSWORD, role })
            .expect(201);
        const [{ id }] = await this.sql<{ id: string }>('SELECT id FROM users WHERE email = $1', [email]);
        if (clientId !== null) {
            await this.sql('UPDATE users SET client_id = $1 WHERE id = $2', [clientId, id]);
        }
        const session = await this._app.get(SessionApp, { strict: false }).start(id, email, false);
        return { id, email, token: session.accessToken };
    }

    /**
     * Starts another session for a user without logging in, as the login does.
     * @param user - The user.
     * @param persistent - Whether the user asks to be remembered.
     * @returns Its access token, and its refresh token as the Cookie header the browser sends.
     */
    public async startSession(user: E2eUser, persistent = false): Promise<{ accessToken: string; cookie: string }> {
        const session = await this._app.get(SessionApp, { strict: false }).start(user.id, user.email, persistent);
        return { accessToken: session.accessToken, cookie: `natiamigos_rt=${session.refreshToken}` };
    }

    /**
     * Registers a client through the API.
     * @param owner - The user that registers it.
     * @param name - The client's name.
     * @param phone - The client's phone.
     */
    public async createClient(owner: E2eUser, name: string, phone: string | null = null): Promise<string> {
        const response = await this.http()
            .post('/api/clients')
            .auth(owner.token, { type: 'bearer' })
            .send({ name, phone })
            .expect(201);
        return (response.body as { id: string }).id;
    }

    /**
     * Creates a natillera through the API.
     * @param owner - The user that creates it.
     * @param year - Its year.
     * @param clientIds - Its clients.
     * @param status - Its status; ACTIVE when omitted.
     */
    public async createNatillera(
        owner: E2eUser,
        year: number,
        clientIds: string[],
        status?: string,
    ): Promise<{ id: string }> {
        const response = await this.http()
            .post('/api/natilleras')
            .auth(owner.token, { type: 'bearer' })
            .send({ year, status, clientIds, ...E2E_TERMS })
            .expect(201);
        return response.body as { id: string };
    }

    /** Stops the API and closes its database connections. */
    public async close(): Promise<void> {
        await this._app.close();
    }
}
