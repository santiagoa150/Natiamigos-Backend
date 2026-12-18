import { HttpStatus } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { Mocked } from '@test/support/unit';
import { HealthApp } from './app/health.app';
import { GetHealthQueryHandler } from './app/query/get-health.query-handler';
import { GetHealthQuery } from './app/query/get-health.query';
import { HealthErrorMessages } from './domain/error/health-error.constant';
import { Health } from './domain/health';
import type { HealthRepository } from './domain/port/health.repository';
import {
    DATABASE_CHECK_TIMEOUT_MS,
    PostgresHealthRepository,
} from './infra/adapter/postgres/postgres-health.repository';
import { HealthController } from './infra/entry-point/http/health.controller';

describe('Health', () => {
    it('is healthy while the database answers', () => {
        const health = Health.of(true);

        expect(health.database).toBe('up');
        expect(health.healthy).toBe(true);
    });

    it('is not healthy when the database does not answer', () => {
        const health = Health.of(false);

        expect(health.database).toBe('down');
        expect(health.healthy).toBe(false);
    });
});

describe('HealthApp', () => {
    let repository: Mocked<HealthRepository>;
    let app: HealthApp;

    beforeEach(() => {
        repository = mockOf<HealthRepository>('isDatabaseReachable');
        app = new HealthApp(repository);
    });

    it.each([
        [true, 'up'],
        [false, 'down'],
    ])('checks the database (reachable: %p)', async (reachable, database) => {
        repository.isDatabaseReachable.mockResolvedValue(reachable);

        expect((await app.check()).database).toBe(database);
    });
});

describe('GetHealthQueryHandler', () => {
    it('delegates to HealthApp', async () => {
        const health = Health.of(true);
        const app = mockOf<HealthApp>('check');
        app.check.mockResolvedValue(health);

        expect(await new GetHealthQueryHandler(app as never).execute()).toBe(health);
    });
});

describe('PostgresHealthRepository', () => {
    let dataSource: Mocked<DataSource>;
    let repository: PostgresHealthRepository;

    beforeEach(() => {
        dataSource = mockOf<DataSource>('query');
        repository = new PostgresHealthRepository(dataSource as never);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('takes the database as reachable when it answers a trivial query', async () => {
        dataSource.query.mockResolvedValue([{ '?column?': 1 }]);

        expect(await repository.isDatabaseReachable()).toBe(true);
        expect(dataSource.query).toHaveBeenCalledWith('SELECT 1');
    });

    it('takes the database as down when the query fails', async () => {
        dataSource.query.mockRejectedValue(new Error('connection refused'));

        expect(await repository.isDatabaseReachable()).toBe(false);
    });

    it('takes the database as down when it does not answer in time', async () => {
        jest.useFakeTimers();
        dataSource.query.mockReturnValue(new Promise(() => undefined));

        const reachable = repository.isDatabaseReachable();
        await jest.advanceTimersByTimeAsync(DATABASE_CHECK_TIMEOUT_MS);

        expect(await reachable).toBe(false);
    });
});

describe('HealthController', () => {
    it('answers the health of a healthy API', async () => {
        const bus = fakeBus().on(GetHealthQuery, () => Health.of(true));

        expect(await new HealthController(bus).get()).toEqual({ status: 'ok', database: 'up' });
    });

    it('answers 503 when the database does not answer', async () => {
        const bus = fakeBus().on(GetHealthQuery, () => Health.of(false));

        const exception = await exceptionOf(() => new HealthController(bus).get());

        expect(exception.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
        expect(exception.message).toBe(HealthErrorMessages.unhealthy());
    });
});
