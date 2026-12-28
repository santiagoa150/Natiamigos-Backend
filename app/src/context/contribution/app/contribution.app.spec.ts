import { HttpStatus } from '@nestjs/common';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { aContribution, aUserSummary } from '@test/support/builders';
import { exceptionOf, fakeBus, mockOf } from '@test/support/unit';
import type { FakeBus, Mocked } from '@test/support/unit';
import { GetClientDependentsQuery } from '../../client/app/query/get-client-dependents.query';
import { GetClientsByIdsQuery } from '../../client/app/query/get-clients-by-ids.query';
import type { ClientSummary } from '../../client/app/query/get-clients-by-ids.query';
import { natilleraClientLockKey } from '../../natillera/app/natillera-client.lock';
import { EnsureNatilleraAcceptsContributionQuery } from '../../natillera/app/query/ensure-natillera-accepts-contribution.query';
import { GetActiveNatilleraSummaryQuery } from '../../natillera/app/query/get-active-natillera-summary.query';
import { GetNatilleraClientIdsQuery } from '../../natillera/app/query/get-natillera-client-ids.query';
import { GetNatilleraSummaryQuery } from '../../natillera/app/query/get-natillera-summary.query';
import type { NatilleraSummary } from '../../natillera/app/query/get-natillera-summary.query';
import { GetUserSummaryQuery } from '../../user/app/query/get-user-summary.query';
import type { Contribution } from '../domain/contribution';
import type { ContributionRepository } from '../domain/port/contribution.repository';
import { ContributionApp } from './contribution.app';

const ANA: ClientSummary = { id: 'client-1', name: 'Ana', phone: null, holder: null };
const BETO: ClientSummary = { id: 'client-2', name: 'Beto', phone: '3001234567', holder: null };
const LUZ: ClientSummary = { id: 'client-3', name: 'Luz', phone: null, holder: { id: 'client-1', name: 'Ana' } };
const SOL: ClientSummary = { id: 'client-4', name: 'Sol', phone: null, holder: { id: 'client-1', name: 'Ana' } };
const SUMMARY: NatilleraSummary = {
    id: 'natillera-1',
    year: 2026,
    status: 'ACTIVE',
    minimumMonthlyContribution: 50_000,
    ticketBooksPerRaffle: 9,
    ticketPrice: 20_000,
    clientIds: ['client-1', 'client-2'],
};

describe('ContributionApp', () => {
    let repository: Mocked<ContributionRepository>;
    let bus: FakeBus;
    let lock: Mocked<LockRepository>;
    let app: ContributionApp;

    beforeEach(() => {
        repository = mockOf<ContributionRepository>(
            'save',
            'delete',
            'getByNatillera',
            'getByClient',
            'existsForClient',
        );
        bus = fakeBus()
            .on(GetNatilleraClientIdsQuery, () => ['client-1', 'client-2'])
            .on(GetClientsByIdsQuery, (query) => [ANA, BETO].filter((client) => query.ids.includes(client.id)))
            .on(GetNatilleraSummaryQuery, () => SUMMARY)
            .on(GetActiveNatilleraSummaryQuery, () => SUMMARY)
            .on(GetUserSummaryQuery, () => aUserSummary({ clientId: 'client-1' }))
            .on(GetClientDependentsQuery, () => [])
            .on(EnsureNatilleraAcceptsContributionQuery, () => undefined);
        lock = mockOf<LockRepository>('runExclusive');
        lock.runExclusive.mockImplementation((_key: string, work: () => Promise<unknown>) => work());
        app = new ContributionApp(repository, bus as never, lock);
    });

    describe('getConsolidated', () => {
        it('gives every client of the natillera with its contributions by month', async () => {
            repository.getByNatillera.mockResolvedValue([aContribution(2), aContribution(1)]);

            const consolidated = await app.getConsolidated('natillera-1');

            expect(consolidated.natilleraId).toBe('natillera-1');
            expect(consolidated.clients.map(({ client }) => client)).toEqual([ANA, BETO]);
            expect(consolidated.clients[0].contributions.map((c) => c.month.toNumber())).toEqual([1, 2]);
            expect(consolidated.clients[1].contributions).toEqual([]);
        });

        it('fails when the natillera does not exist', async () => {
            bus.on(GetNatilleraClientIdsQuery, () => null);

            expect((await exceptionOf(() => app.getConsolidated('natillera-9'))).getStatus()).toBe(
                HttpStatus.NOT_FOUND,
            );
        });
    });

    describe('getStatement', () => {
        it('gives what a client contributed to a natillera', async () => {
            const contributions = [aContribution(1)];
            repository.getByClient.mockResolvedValue(contributions);

            await expect(app.getStatement('natillera-1', 'client-1')).resolves.toEqual({
                natillera: SUMMARY,
                client: ANA,
                contributions,
            });
        });

        it('fails when the natillera does not exist', async () => {
            bus.on(GetNatilleraSummaryQuery, () => null);

            expect((await exceptionOf(() => app.getStatement('natillera-9', 'client-1'))).getStatus()).toBe(
                HttpStatus.NOT_FOUND,
            );
        });

        it('fails, with a code, for a client that does not take part', async () => {
            const error = await exceptionOf(() => app.getStatement('natillera-1', 'client-9'));

            expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect(error.code).toBe('CLIENT_NOT_IN_NATILLERA');
        });

        it('fails when the client no longer exists', async () => {
            bus.on(GetClientsByIdsQuery, () => []);
            repository.getByClient.mockResolvedValue([]);

            expect((await exceptionOf(() => app.getStatement('natillera-1', 'client-1'))).message).toContain(
                'does not exist',
            );
        });
    });

    describe('getStatementOfUser', () => {
        it("gives the statement of the user's client in the active natillera", async () => {
            repository.getByClient.mockResolvedValue([]);

            const statement = await app.getStatementOfUser('user-1');

            expect(statement.client).toBe(ANA);
            expect(statement.dependents).toEqual([]);
        });

        it('gives the statements of the dependents of the client that take part in the natillera', async () => {
            bus.on(GetActiveNatilleraSummaryQuery, () => ({ ...SUMMARY, clientIds: ['client-1', 'client-3'] }));
            bus.on(GetClientDependentsQuery, () => [LUZ, SOL]);
            const luz = [aContribution(1, 30_000, 'client-3')];
            repository.getByClient.mockImplementation((_natilleraId: unknown, clientId: { toString(): string }) =>
                Promise.resolve(clientId.toString() === 'client-3' ? luz : []),
            );

            const statement = await app.getStatementOfUser('user-1');

            expect(bus.sent(GetClientDependentsQuery)[0].holderId).toBe('client-1');
            expect(statement.dependents).toEqual([
                {
                    natillera: expect.objectContaining({ id: 'natillera-1' }) as unknown,
                    client: LUZ,
                    contributions: luz,
                },
            ]);
        });

        it.each<[string, (bus: FakeBus) => void, string]>([
            [
                'the user is not linked to a client',
                (b) => b.on(GetUserSummaryQuery, () => aUserSummary()),
                'USER_WITHOUT_CLIENT',
            ],
            ['the user does not exist', (b) => b.on(GetUserSummaryQuery, () => null), 'USER_WITHOUT_CLIENT'],
            ['no natillera is active', (b) => b.on(GetActiveNatilleraSummaryQuery, () => null), 'NO_ACTIVE_NATILLERA'],
            [
                'the client does not take part in it',
                (b) => b.on(GetUserSummaryQuery, () => aUserSummary({ clientId: 'client-9' })),
                'CLIENT_NOT_IN_NATILLERA',
            ],
        ])('fails when %s', async (_case, arrange, code) => {
            arrange(bus);

            const error = await exceptionOf(() => app.getStatementOfUser('user-1'));

            expect(error.getStatus()).toBe(HttpStatus.NOT_FOUND);
            expect(error.code).toBe(code);
        });
    });

    describe('record', () => {
        it('checks the natillera and saves the contribution holding the natillera-client lock', async () => {
            const stored = aContribution(4, 60_000);
            repository.save.mockResolvedValue(stored);
            lock.runExclusive.mockImplementation(async (_key: string, work: () => Promise<unknown>) => {
                expect(bus.sent(EnsureNatilleraAcceptsContributionQuery)).toHaveLength(0);
                const result = await work();
                expect(repository.save).toHaveBeenCalled();
                return result;
            });

            const contribution = await app.record('natillera-1', 'client-1', 4, 60_000, 'user-2');

            expect(lock.runExclusive).toHaveBeenCalledWith(
                natilleraClientLockKey('natillera-1', 'client-1'),
                expect.any(Function),
            );
            expect(bus.sent(EnsureNatilleraAcceptsContributionQuery)[0]).toEqual(
                new EnsureNatilleraAcceptsContributionQuery('natillera-1', 'client-1'),
            );
            const [saved] = repository.save.mock.calls[0] as [Contribution];
            expect(saved.amount.toNumber()).toBe(60_000);
            expect(saved.audit.createdBy.toString()).toBe('user-2');
            expect(saved.audit.updatedBy.toString()).toBe('user-2');
            expect(contribution).toBe(stored);
        });

        it('does not save when the natillera does not accept it', async () => {
            bus.on(EnsureNatilleraAcceptsContributionQuery, () => {
                throw new Error('finished');
            });

            await expect(app.record('natillera-1', 'client-1', 4, 60_000, 'user-1')).rejects.toThrow('finished');
            expect(repository.save).not.toHaveBeenCalled();
        });

        it('validates the contribution before taking the lock', async () => {
            expect((await exceptionOf(() => app.record('natillera-1', 'client-1', 12, 1, 'user-1'))).getStatus()).toBe(
                HttpStatus.BAD_REQUEST,
            );
            expect(lock.runExclusive).not.toHaveBeenCalled();
        });
    });

    describe('clear', () => {
        it('deletes the contribution of the month', async () => {
            await app.clear('natillera-1', 'client-1', 4, 'user-1');

            expect(repository.delete).toHaveBeenCalledWith(
                expect.objectContaining({ month: expect.anything() as unknown }),
            );
            expect(bus.sent(EnsureNatilleraAcceptsContributionQuery)).toHaveLength(1);
        });
    });

    it('tells whether a client has contributions', async () => {
        repository.existsForClient.mockResolvedValue(true);

        await expect(app.hasContributions('natillera-1', 'client-1')).resolves.toBe(true);
    });
});
