import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { RaffleErrorMessages } from './error/raffle-error.constant';
import { TicketsPerClientValueObject } from './value-object/raffle-amounts.value-object';

/**
 * RaffleParticipantData is a client that takes part in a raffle, as it is stored.
 */
export interface RaffleParticipantData {
    readonly clientId: string;
    /** How many tickets the client sells: the tickets per client of the raffle, or one less. */
    readonly tickets: number;
}

/**
 * RaffleDistributionData is how the tickets of a raffle are split among its clients, as it is stored.
 */
export interface RaffleDistributionData {
    readonly ticketsPerClient: number;
    /** Whether every client sells the same tickets; when not, some sell one less. */
    readonly homogeneous: boolean;
    readonly participants: readonly RaffleParticipantData[];
}

/**
 * RaffleParticipant is a client that takes part in a raffle and how many tickets it sells. The client is referenced by
 * its identifier, owned by the client context.
 */
export class RaffleParticipant {
    /**
     * @param _clientId - The identifier of the client.
     * @param _tickets - How many tickets it sells.
     */
    constructor(
        private readonly _clientId: IdValueObject,
        private readonly _tickets: TicketsPerClientValueObject,
    ) {}

    get clientId(): IdValueObject {
        return this._clientId;
    }

    get tickets(): TicketsPerClientValueObject {
        return this._tickets;
    }
}

/**
 * RaffleDistribution is how the tickets of a raffle are split among the clients of its natillera, taken when the
 * raffle starts: later changes to the clients of the natillera do not change it. Every ticket is given out, and every
 * client sells the same tickets when they split evenly. When they do not, each client sells the tickets rounded up,
 * except as many clients as needed to give out exactly every ticket, who sell one less: they are chosen by whoever
 * starts the raffle, and the raffle is not homogeneous.
 */
export class RaffleDistribution {
    /**
     * @param _ticketsPerClient - How many tickets each client sells, except the ones with one less.
     * @param _homogeneous - Whether every client sells the same tickets.
     * @param _participants - The clients that take part and the tickets each one sells.
     */
    private constructor(
        private readonly _ticketsPerClient: TicketsPerClientValueObject,
        private readonly _homogeneous: boolean,
        private readonly _participants: readonly RaffleParticipant[],
    ) {}

    /**
     * Creates a RaffleDistribution from existing data.
     * @throws Exception (400) if the participants do not match the tickets per client and the homogeneous flag.
     */
    public static create(data: RaffleDistributionData): RaffleDistribution {
        const ticketsPerClient = TicketsPerClientValueObject.create(data.ticketsPerClient);
        const per = ticketsPerClient.toNumber();
        const clientIds = new Set(data.participants.map((participant) => participant.clientId));
        const valid =
            data.participants.length > 0 &&
            clientIds.size === data.participants.length &&
            data.participants.every(
                (participant) => participant.tickets === per || (participant.tickets === per - 1 && !data.homogeneous),
            ) &&
            (data.homogeneous || data.participants.some((participant) => participant.tickets === per - 1));
        if (!valid) {
            throw new Exception(RaffleErrorMessages.invalidParticipants(), HttpStatus.BAD_REQUEST);
        }
        return new RaffleDistribution(
            ticketsPerClient,
            data.homogeneous,
            data.participants.map(
                (participant) =>
                    new RaffleParticipant(
                        new IdValueObject(participant.clientId),
                        TicketsPerClientValueObject.create(participant.tickets),
                    ),
            ),
        );
    }

    /**
     * Splits the tickets of a raffle among the clients of its natillera.
     * @param tickets - How many tickets the raffle sells.
     * @param clientIds - The identifiers of the clients of the natillera.
     * @param shortClientIds - The identifiers of the clients that sell one ticket less when the tickets do not split
     * evenly; exactly as many as needed. An empty list, or none, when they split evenly.
     * @throws Exception (400) if the natillera has no clients or more clients than tickets, or if the clients with one
     * ticket less are not valid, not clients of the natillera or not as many as needed.
     */
    public static split(tickets: number, clientIds: readonly string[], shortClientIds: unknown): RaffleDistribution {
        if (clientIds.length === 0) {
            throw new Exception(RaffleErrorMessages.noClients(), HttpStatus.BAD_REQUEST);
        }
        if (clientIds.length > tickets) {
            throw new Exception(RaffleErrorMessages.tooManyClients(clientIds.length, tickets), HttpStatus.BAD_REQUEST);
        }

        const per = Math.ceil(tickets / clientIds.length);
        const expected = per * clientIds.length - tickets;
        const short = RaffleDistribution.shortClients(shortClientIds);
        const members = new Set(clientIds);
        const outsider = [...short].find((clientId) => !members.has(clientId));
        if (outsider !== undefined) {
            throw new Exception(RaffleErrorMessages.shortClientNotInNatillera(outsider), HttpStatus.BAD_REQUEST);
        }
        if (short.size !== expected) {
            throw new Exception(
                RaffleErrorMessages.wrongShortClients(expected, short.size, per),
                HttpStatus.BAD_REQUEST,
            );
        }

        return RaffleDistribution.create({
            ticketsPerClient: per,
            homogeneous: expected === 0,
            participants: clientIds.map((clientId) => ({
                clientId,
                tickets: short.has(clientId) ? per - 1 : per,
            })),
        });
    }

    private static shortClients(value: unknown): Set<string> {
        if (value === undefined || value === null) {
            return new Set();
        }
        if (!Array.isArray(value) || !value.every((clientId) => typeof clientId === 'string')) {
            throw new Exception(RaffleErrorMessages.invalidShortClients(), HttpStatus.BAD_REQUEST);
        }
        const short = new Set(value);
        if (short.size !== value.length) {
            throw new Exception(RaffleErrorMessages.invalidShortClients(), HttpStatus.BAD_REQUEST);
        }
        return short;
    }

    /**
     * How many tickets each client sells, except the ones with one less.
     */
    get ticketsPerClient(): TicketsPerClientValueObject {
        return this._ticketsPerClient;
    }

    /**
     * Whether every client sells the same tickets.
     */
    get homogeneous(): boolean {
        return this._homogeneous;
    }

    /**
     * The clients that take part and the tickets each one sells, in the order they were given.
     */
    get participants(): readonly RaffleParticipant[] {
        return this._participants;
    }

    /**
     * The identifiers of the clients that sell one ticket less; none when the raffle is homogeneous.
     */
    get shortClientIds(): string[] {
        return this._participants
            .filter((participant) => participant.tickets.toNumber() < this._ticketsPerClient.toNumber())
            .map((participant) => participant.clientId.toString());
    }
}
