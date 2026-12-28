import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MAX_TICKET_BOOKS, MAX_TICKET_PRICE } from '../../../../domain/value-object/raffle-amounts.value-object';

/**
 * StartRaffleRequest represents the HTTP request body to start a raffle in a natillera.
 */
export class StartRaffleRequest {
    @ApiProperty({ description: 'The day the raffle starts, as YYYY-MM-DD.', example: '2026-03-01' })
    startDate!: string;

    @ApiProperty({
        description: 'The day the raffle is drawn, as YYYY-MM-DD; not before the start date.',
        example: '2026-03-28',
    })
    drawDate!: string;

    @ApiPropertyOptional({
        description:
            `How many ticket books of 100 tickets, numbered 00 to 99, the raffle sells, from 1 to ${MAX_TICKET_BOOKS}. ` +
            'The ticket books per raffle of the natillera when omitted.',
        example: 9,
    })
    ticketBooks?: number;

    @ApiPropertyOptional({
        description:
            `The price of each ticket, in Colombian pesos, from 1 to ${MAX_TICKET_PRICE}. The ticket price of the ` +
            'natillera when omitted.',
        example: 20000,
    })
    ticketPrice?: number;

    @ApiPropertyOptional({
        description:
            'The tickets are split among the clients the natillera has now, each one selling the tickets rounded up. ' +
            'When they do not split evenly, these clients sell one ticket less: exactly as many as needed to give out ' +
            'every ticket, each once and all of them clients of the natillera. Empty, or omitted, when they split ' +
            'evenly.',
        type: [String],
        example: ['c4a7e2b1-...', 'd8f3b6c2-...'],
    })
    shortClientIds?: string[];
}
