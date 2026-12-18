import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import type { Response } from 'supertest';
import { natilleraClientLockKey } from '../../app/src/context/natillera/app/natillera-client.lock';
import { E2eApp } from './support/e2e-app';
import type { E2eUser } from './support/e2e-app';

/**
 * Removing a client from the natillera (natillera context) and recording one of its contributions (contribution
 * context) must not interleave: otherwise a contribution can be recorded for a client that is being removed, leaving it
 * outside the natillera. Both hold the natillera-client lock; these tests hold it themselves to force the interleaving.
 */
describe('Natillera-client lock (e2e)', () => {
    let app: E2eApp;
    let owner: E2eUser;
    let ana: string;
    let beto: string;
    let natilleraId: string;

    beforeAll(async () => {
        app = await E2eApp.start();
    });

    beforeEach(async () => {
        await app.reset();
        owner = await app.createUser('OWNER');
        ana = await app.createClient(owner, 'Ana');
        beto = await app.createClient(owner, 'Beto');
        ({ id: natilleraId } = await app.createNatillera(owner, 2026, [ana, beto]));
    });

    afterAll(async () => {
        await app.close();
    });

    /** Holds the lock of the natillera and Beto, runs the request and, while the request waits, the change. */
    async function whileLocked(request: () => Promise<Response>, change: () => Promise<unknown>): Promise<Response> {
        const lock = app.nest.get<symbol, LockRepository>(LOCK_REPOSITORY, { strict: false });
        let pending!: Promise<Response>;
        await lock.runExclusive(natilleraClientLockKey(natilleraId, beto), async () => {
            pending = request();
            const settled = await Promise.race([pending.then(() => true), wait(500).then(() => false)]);
            expect(settled).toBe(false);
            await change();
        });
        return pending;
    }

    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const removeBeto = () =>
        app
            .http()
            .delete(`/api/natilleras/active/clients/${beto}`)
            .auth(owner.token, { type: 'bearer' })
            .then((r) => r);
    const recordBeto = () =>
        app
            .http()
            .put(`/api/natilleras/${natilleraId}/contributions/${beto}/1`)
            .auth(owner.token, { type: 'bearer' })
            .send({ amount: 1000 })
            .then((r) => r);

    it('a removal waits for a contribution being recorded, and then keeps the client', async () => {
        const response = await whileLocked(removeBeto, () =>
            app.sql(
                `INSERT INTO contributions
                    (natillera_id, client_id, month, amount, created_at, created_by, updated_at, updated_by)
                 VALUES ($1, $2, 1, 1000, now(), $3, now(), $3)`,
                [natilleraId, beto, owner.id],
            ),
        );

        expect(response.status).toBe(409);
        expect((response.body as { code: string }).code).toBe('CLIENT_HAS_CONTRIBUTIONS');
    });

    it('a contribution waits for the removal of its client, and then is rejected', async () => {
        const response = await whileLocked(recordBeto, () =>
            app.sql('DELETE FROM natillera_clients WHERE natillera_id = $1 AND client_id = $2', [natilleraId, beto]),
        );

        expect(response.status).toBe(409);
        expect(await app.sql('SELECT * FROM contributions')).toEqual([]);
    });

    it('does not make other clients wait', async () => {
        const lock = app.nest.get<symbol, LockRepository>(LOCK_REPOSITORY, { strict: false });

        await lock.runExclusive(natilleraClientLockKey(natilleraId, beto), async () => {
            await app
                .http()
                .put(`/api/natilleras/${natilleraId}/contributions/${ana}/1`)
                .auth(owner.token, { type: 'bearer' })
                .send({ amount: 1000 })
                .expect(200);
        });
    });

    it('never leaves a contribution outside the natillera when both run at once', async () => {
        for (let round = 0; round < 10; round++) {
            await app.reset();
            owner = await app.createUser('OWNER');
            ana = await app.createClient(owner, 'Ana');
            beto = await app.createClient(owner, 'Beto');
            ({ id: natilleraId } = await app.createNatillera(owner, 2026, [ana, beto]));

            const [removal, contribution] = await Promise.all([removeBeto(), recordBeto()]);

            const orphans = await app.sql(
                `SELECT 1 FROM contributions c
                 WHERE NOT EXISTS (SELECT 1 FROM natillera_clients nc
                                   WHERE nc.natillera_id = c.natillera_id AND nc.client_id = c.client_id)`,
            );
            expect(orphans).toEqual([]);
            expect([removal.status, contribution.status].sort()).toEqual([200, 409]);
        }
    });
});
