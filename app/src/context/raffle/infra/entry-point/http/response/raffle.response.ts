import { ApiProperty } from '@nestjs/swagger';
import { Raffle, TICKETS_PER_BOOK } from '../../../../domain/raffle';
import { RaffleStatus } from '../../../../domain/value-object/raffle-status.value-object';

/**
 * RaffleResponse represents a raffle in the HTTP response body.
 */
export class RaffleResponse {
    @ApiProperty({ description: 'The unique identifier of the raffle.', example: 'e7f1c3a9-...' })
    id!: string;

    @ApiProperty({ description: 'The identifier of the natillera that runs it.', example: 'b3d9f1e2-...' })
    natilleraId!: string;

    @ApiProperty({ description: 'The day the raffle starts, as YYYY-MM-DD.', example: '2026-03-01' })
    startDate!: string;

    @ApiProperty({ description: 'The day the raffle is drawn, as YYYY-MM-DD.', example: '2026-03-28' })
    drawDate!: string;

    @ApiProperty({
        description:
            'SELECTING_NUMBERS from when it starts until someone closes the selection, IN_PROGRESS then until someone ' +
            'finishes it, FINISHED once finished with its profit.',
        enum: RaffleStatus,
        example: RaffleStatus.SELECTING_NUMBERS,
    })
    status!: string;

    @ApiProperty({ description: `How many ticket books of ${TICKETS_PER_BOOK} tickets it sells.`, example: 9 })
    ticketBooks!: number;

    @ApiProperty({ description: 'The price of each ticket, in Colombian pesos.', example: 20000 })
    ticketPrice!: number;

    @ApiProperty({
        description: 'What it collects when every ticket is sold, in Colombian pesos.',
        example: 18000000,
    })
    collected!: number;

    @ApiProperty({ description: 'How many clients of the natillera take part in it.', example: 150 })
    clients!: number;

    @ApiProperty({
        description: 'How many tickets each client sells, except the ones with one less.',
        example: 6,
    })
    ticketsPerClient!: number;

    @ApiProperty({
        description: 'Whether every client sells the same tickets; when not, some sell one less.',
        example: true,
    })
    homogeneous!: boolean;

    @ApiProperty({
        description: 'The identifiers of the clients that sell one ticket less; empty when it is homogeneous.',
        type: [String],
        example: [],
    })
    shortClientIds!: string[];

    @ApiProperty({
        description:
            'How many of its tickets have their number (ticket book and number from 00 to 99) assigned to a client. ' +
            'Its selection of numbers can be closed only once every ticket has one.',
        example: 0,
    })
    assignedTickets!: number;

    @ApiProperty({
        description: 'What it earned, in Colombian pesos; null until it is finished.',
        example: 9000000,
        nullable: true,
        type: Number,
    })
    profit!: number | null;

    @ApiProperty({ description: 'When it was started, in ISO 8601.', example: '2026-03-01T14:30:00.000Z' })
    createdAt!: string;

    @ApiProperty({ description: 'The identifier of the user that started it.', example: 'a1c8e5d4-...' })
    createdBy!: string;

    @ApiProperty({
        description: 'When its selection of numbers was closed, in ISO 8601; null until then.',
        example: '2026-03-05T14:30:00.000Z',
        nullable: true,
        type: String,
    })
    selectionClosedAt!: string | null;

    @ApiProperty({
        description: 'The identifier of the user that closed its selection of numbers; null until then.',
        example: 'a1c8e5d4-...',
        nullable: true,
        type: String,
    })
    selectionClosedBy!: string | null;

    @ApiProperty({
        description: 'When it was finished, in ISO 8601; null until then.',
        example: '2026-03-28T20:00:00.000Z',
        nullable: true,
        type: String,
    })
    finishedAt!: string | null;

    @ApiProperty({
        description: 'The identifier of the user that finished it; null until then.',
        example: 'a1c8e5d4-...',
        nullable: true,
        type: String,
    })
    finishedBy!: string | null;

    /**
     * Creates a RaffleResponse from a Raffle domain entity.
     * @param raffle - The domain entity to convert.
     */
    public static fromDomain(raffle: Raffle): RaffleResponse {
        return RaffleResponse.fill(new RaffleResponse(), raffle);
    }

    /**
     * Fills a RaffleResponse, or one that extends it, with a Raffle domain entity.
     * @param response - The response to fill.
     * @param raffle - The domain entity to convert.
     */
    protected static fill<T extends RaffleResponse>(response: T, raffle: Raffle): T {
        response.id = raffle.id.toString();
        response.natilleraId = raffle.natilleraId.toString();
        response.startDate = raffle.startDate.toString();
        response.drawDate = raffle.drawDate.toString();
        response.status = raffle.status.toString();
        response.ticketBooks = raffle.ticketBooks.toNumber();
        response.ticketPrice = raffle.ticketPrice.toNumber();
        response.collected = raffle.collected;
        response.clients = raffle.distribution.participants.length;
        response.ticketsPerClient = raffle.distribution.ticketsPerClient.toNumber();
        response.homogeneous = raffle.distribution.homogeneous;
        response.shortClientIds = raffle.distribution.shortClientIds;
        response.assignedTickets = raffle.assignedTickets.toNumber();
        response.profit = raffle.profit?.toNumber() ?? null;
        response.createdAt = raffle.createdAt.toIsoString();
        response.createdBy = raffle.createdBy.toString();
        response.selectionClosedAt = raffle.selectionClosedAt?.toIsoString() ?? null;
        response.selectionClosedBy = raffle.selectionClosedBy?.toString() ?? null;
        response.finishedAt = raffle.finishedAt?.toIsoString() ?? null;
        response.finishedBy = raffle.finishedBy?.toString() ?? null;
        return response;
    }
}
