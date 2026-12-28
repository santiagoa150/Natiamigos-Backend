import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import { RaffleDistribution } from './raffle-distribution';
import type { RaffleDistributionData } from './raffle-distribution';

const clients = (count: number): string[] => Array.from({ length: count }, (_, index) => `client-${index + 1}`);

function ticketsOf(distribution: RaffleDistribution): Record<string, number> {
    return Object.fromEntries(
        distribution.participants.map((each) => [each.clientId.toString(), each.tickets.toNumber()]),
    );
}

describe('RaffleDistribution', () => {
    describe('split', () => {
        it('gives every client the same tickets when they split evenly', () => {
            const distribution = RaffleDistribution.split(900, clients(150), undefined);

            expect(distribution.ticketsPerClient.toNumber()).toBe(6);
            expect(distribution.homogeneous).toBe(true);
            expect(distribution.participants).toHaveLength(150);
            expect(distribution.participants.every((each) => each.tickets.toNumber() === 6)).toBe(true);
            expect(distribution.shortClientIds).toEqual([]);
        });

        it('accepts an empty list of clients with one less when they split evenly', () => {
            expect(RaffleDistribution.split(300, clients(3), []).homogeneous).toBe(true);
        });

        it('rounds up and gives one less to the chosen clients when they do not split evenly', () => {
            const distribution = RaffleDistribution.split(900, clients(22), ['client-22', 'client-3']);

            expect(distribution.ticketsPerClient.toNumber()).toBe(41);
            expect(distribution.homogeneous).toBe(false);
            expect(distribution.shortClientIds).toEqual(['client-3', 'client-22']);
            const tickets = ticketsOf(distribution);
            expect(tickets['client-3']).toBe(40);
            expect(tickets['client-22']).toBe(40);
            expect(tickets['client-1']).toBe(41);
            expect(Object.values(tickets).reduce((sum, each) => sum + each, 0)).toBe(900);
        });

        it('gives each client one ticket when there are as many tickets as clients', () => {
            const distribution = RaffleDistribution.split(100, clients(100), null);

            expect(distribution.ticketsPerClient.toNumber()).toBe(1);
            expect(distribution.homogeneous).toBe(true);
        });

        it('needs at least one client', () => {
            const error = syncExceptionOf(() => RaffleDistribution.split(900, [], undefined));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('no clients');
        });

        it('does not leave clients without tickets', () => {
            const error = syncExceptionOf(() => RaffleDistribution.split(100, clients(101), undefined));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('101 clients');
        });

        it.each([
            ['none', undefined, 0],
            ['too few', ['client-1'], 1],
            ['too many', ['client-1', 'client-2', 'client-3'], 3],
        ])('needs exactly as many clients with one less as the split needs: %s', (_, short, given) => {
            const error = syncExceptionOf(() => RaffleDistribution.split(900, clients(22), short));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain(`2 clients get 40 tickets instead of 41, but ${given} were chosen`);
        });

        it('does not take clients with one less when the tickets split evenly', () => {
            const error = syncExceptionOf(() => RaffleDistribution.split(300, clients(3), ['client-1']));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        });

        it('takes only clients of the natillera as clients with one less', () => {
            const error = syncExceptionOf(() => RaffleDistribution.split(900, clients(22), ['client-1', 'stranger']));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('"stranger"');
        });

        it.each([
            ['not a list', 'client-1'],
            ['not identifiers', [1, 2]],
            ['repeated clients', ['client-1', 'client-1']],
        ])('rejects clients with one less that are %s', (_, short) => {
            const error = syncExceptionOf(() => RaffleDistribution.split(900, clients(22), short));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('clients with one ticket less are not valid');
        });
    });

    describe('create', () => {
        const stored: RaffleDistributionData = {
            ticketsPerClient: 41,
            homogeneous: false,
            participants: [
                { clientId: 'client-1', tickets: 41 },
                { clientId: 'client-2', tickets: 40 },
            ],
        };

        it('is created from stored data', () => {
            const distribution = RaffleDistribution.create(stored);

            expect(distribution.ticketsPerClient.toNumber()).toBe(41);
            expect(distribution.homogeneous).toBe(false);
            expect(distribution.shortClientIds).toEqual(['client-2']);
        });

        it.each([
            ['no participants', { participants: [] }],
            ['a client twice', { participants: [stored.participants[0], stored.participants[0]] }],
            ['a client with other tickets', { participants: [{ clientId: 'client-1', tickets: 39 }] }],
            ['one less in a homogeneous raffle', { homogeneous: true }],
            ['no one with one less in a raffle that is not homogeneous', { participants: [stored.participants[0]] }],
        ])('rejects stored data with %s', (_, change) => {
            const error = syncExceptionOf(() => RaffleDistribution.create({ ...stored, ...change }));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('participants of the raffle are not valid');
        });

        it('rejects tickets per client that are not valid', () => {
            const error = syncExceptionOf(() => RaffleDistribution.create({ ...stored, ticketsPerClient: 0 }));

            expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
            expect(error.message).toContain('tickets per client');
        });
    });
});
