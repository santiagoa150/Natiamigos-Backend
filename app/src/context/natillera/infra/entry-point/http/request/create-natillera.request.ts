import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { NatilleraStatus } from '../../../../domain/value-object/natillera-status.value-object';

/**
 * CreateNatilleraRequest represents the HTTP request body to start the natillera of a year.
 */
export class CreateNatilleraRequest {
    @ApiProperty({ description: 'The year of the natillera; there is one per year.', example: 2026 })
    year!: number;

    @ApiPropertyOptional({
        description:
            'The status of the natillera. ACTIVE when omitted; only one natillera can be active. Use FINISHED to record a past year.',
        enum: NatilleraStatus,
        example: NatilleraStatus.ACTIVE,
    })
    status?: string;

    @ApiProperty({
        description: 'The fixed fee charged for running the natillera, in Colombian pesos.',
        example: 20000,
    })
    managementFee!: number;

    @ApiProperty({
        description: 'The minimum contribution each member pays every month, in Colombian pesos.',
        example: 50000,
    })
    minimumMonthlyContribution!: number;

    @ApiProperty({
        description: 'The days a member has to pay the monthly contribution before being fined (0 to 31).',
        example: 10,
    })
    penaltyFreeDays!: number;

    @ApiProperty({
        description: 'The fine charged for each week a contribution is late, in Colombian pesos.',
        example: 5000,
    })
    latePenaltyPerWeek!: number;

    @ApiProperty({
        description: 'The interest charged on loans, as a monthly percentage from 0 to 100.',
        example: 2.5,
    })
    loanInterestPercentage!: number;

    @ApiProperty({ description: 'The most clients the natillera can have, from 1 to 10000.', example: 30 })
    clientLimit!: number;

    @ApiProperty({
        description:
            'How many ticket books (talonarios) of 100 tickets, numbered 00 to 99, are sold in every raffle, from 1 ' +
            'to 100. Each raffle copies it when it starts, and can change it.',
        example: 9,
    })
    ticketBooksPerRaffle!: number;

    @ApiProperty({
        description:
            'The price of each raffle ticket (boleta), in Colombian pesos, from 1 to 1000000. Each raffle copies it ' +
            'when it starts, and can change it.',
        example: 20000,
    })
    ticketPrice!: number;

    @ApiProperty({
        description:
            'The identifiers of the clients that take part in the natillera: at least one and at most the client ' +
            'limit. Every client must exist; repeated identifiers are counted once.',
        type: String,
        isArray: true,
        example: ['b3d9f1e2-...'],
    })
    clientIds!: string[];
}
