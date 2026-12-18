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

    @ApiProperty({
        description: 'When the contribution was first recorded, in ISO 8601.',
        example: '2026-03-05T14:30:00.000Z',
    })
    createdAt!: string;

    @ApiProperty({ description: 'The identifier of the user that first recorded it.', example: 'a1c8e5d4-...' })
    createdBy!: string;

    @ApiProperty({
        description: 'When its amount was last recorded, in ISO 8601; the same as createdAt until it changes.',
        example: '2026-03-07T09:15:00.000Z',
    })
    updatedAt!: string;

    @ApiProperty({ description: 'The identifier of the user that last recorded its amount.', example: 'a1c8e5d4-...' })
    updatedBy!: string;

    /**
     * Creates a MonthlyContributionResponse from a Contribution domain entity.
     * @param contribution - The domain entity to convert.
     */
    public static fromDomain(contribution: Contribution): MonthlyContributionResponse {
        return MonthlyContributionResponse.fill(new MonthlyContributionResponse(), contribution);
    }

    /**
     * Copies the month, the amount and the audit of a contribution into a response.
     * @param response - The response to fill.
     * @param contribution - The domain entity to copy.
     */
    protected static fill<T extends MonthlyContributionResponse>(response: T, contribution: Contribution): T {
        const { audit } = contribution;
        response.month = contribution.month.toNumber();
        response.amount = contribution.amount.toNumber();
        response.createdAt = audit.createdAt.toIsoString();
        response.createdBy = audit.createdBy.toString();
        response.updatedAt = audit.updatedAt.toIsoString();
        response.updatedBy = audit.updatedBy.toString();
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
        const response = MonthlyContributionResponse.fill(new ContributionResponse(), contribution);
        response.natilleraId = contribution.natilleraId.toString();
        response.clientId = contribution.clientId.toString();
        return response;
    }
}
