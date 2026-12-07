import { ApiProperty } from '@nestjs/swagger';
import { Contribution } from '../../../../domain/contribution';

/**
 * MonthlyContributionResponse represents how much a client contributed in a month.
 */
export class MonthlyContributionResponse {
    @ApiProperty({ description: 'The month, from 1 (January) to 11 (November).', example: 3 })
    month!: number;

    @ApiProperty({ description: 'The amount contributed, in Colombian pesos.', example: 50000 })
    amount!: number;

    /**
     * Creates a MonthlyContributionResponse from a Contribution domain entity.
     * @param contribution - The domain entity to convert.
     */
    public static fromDomain(contribution: Contribution): MonthlyContributionResponse {
        const response = new MonthlyContributionResponse();
        response.month = contribution.month.toNumber();
        response.amount = contribution.amount.toNumber();
        return response;
    }
}

/**
 * ContributionResponse represents a recorded contribution in the HTTP response body.
 */
export class ContributionResponse extends MonthlyContributionResponse {
    @ApiProperty({ description: 'The identifier of the natillera.', example: 'b3d9f1e2-...' })
    natilleraId!: string;

    @ApiProperty({ description: 'The identifier of the client.', example: 'c4e0a2f3-...' })
    clientId!: string;

    /**
     * Creates a ContributionResponse from a Contribution domain entity.
     * @param contribution - The domain entity to convert.
     */
    public static fromDomain(contribution: Contribution): ContributionResponse {
        const response = new ContributionResponse();
        response.natilleraId = contribution.natilleraId.toString();
        response.clientId = contribution.clientId.toString();
        response.month = contribution.month.toNumber();
        response.amount = contribution.amount.toNumber();
        return response;
    }
}
