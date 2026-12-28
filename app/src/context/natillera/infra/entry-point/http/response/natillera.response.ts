import { ApiProperty } from '@nestjs/swagger';
import { Natillera } from '../../../../domain/natillera';
import { NatilleraStatus } from '../../../../domain/value-object/natillera-status.value-object';

/**
 * NatilleraResponse represents a natillera in the HTTP response body.
 */
export class NatilleraResponse {
    @ApiProperty({ description: 'The unique identifier of the natillera.', example: 'b3d9f1e2-...' })
    id!: string;

    @ApiProperty({ description: 'The year of the natillera.', example: 2026 })
    year!: number;

    @ApiProperty({
        description: 'The status of the natillera: ACTIVE while its year runs, FINISHED once closed.',
        enum: NatilleraStatus,
        example: NatilleraStatus.ACTIVE,
    })
    status!: string;

    @ApiProperty({ description: 'The fixed management fee, in Colombian pesos.', example: 20000 })
    managementFee!: number;

    @ApiProperty({ description: 'The minimum monthly contribution, in Colombian pesos.', example: 50000 })
    minimumMonthlyContribution!: number;

    @ApiProperty({ description: 'The days to pay the monthly contribution before being fined.', example: 10 })
    penaltyFreeDays!: number;

    @ApiProperty({ description: 'The fine for each week a contribution is late, in Colombian pesos.', example: 5000 })
    latePenaltyPerWeek!: number;

    @ApiProperty({ description: 'The loan interest, as a monthly percentage from 0 to 100.', example: 2.5 })
    loanInterestPercentage!: number;

    @ApiProperty({ description: 'The most clients the natillera can have.', example: 30 })
    clientLimit!: number;

    @ApiProperty({ description: 'How many ticket books of 100 tickets are sold in every raffle.', example: 9 })
    ticketBooksPerRaffle!: number;

    @ApiProperty({ description: 'The price of each raffle ticket, in Colombian pesos.', example: 20000 })
    ticketPrice!: number;

    @ApiProperty({
        description: 'The identifiers of the clients that take part in the natillera.',
        type: String,
        isArray: true,
        example: ['b3d9f1e2-...'],
    })
    clientIds!: string[];

    /**
     * Creates a NatilleraResponse from a Natillera domain entity.
     * @param natillera - The domain entity to convert.
     */
    public static fromDomain(natillera: Natillera): NatilleraResponse {
        const response = new NatilleraResponse();
        response.id = natillera.id.toString();
        response.year = natillera.year.toNumber();
        response.status = natillera.status.toString();
        response.managementFee = natillera.managementFee.toNumber();
        response.minimumMonthlyContribution = natillera.minimumMonthlyContribution.toNumber();
        response.penaltyFreeDays = natillera.penaltyFreeDays.toNumber();
        response.latePenaltyPerWeek = natillera.latePenaltyPerWeek.toNumber();
        response.loanInterestPercentage = natillera.loanInterestPercentage.toNumber();
        response.clientLimit = natillera.clientLimit.toNumber();
        response.ticketBooksPerRaffle = natillera.ticketBooksPerRaffle.toNumber();
        response.ticketPrice = natillera.ticketPrice.toNumber();
        response.clientIds = natillera.clientIds.map((clientId) => clientId.toString());
        return response;
    }
}
