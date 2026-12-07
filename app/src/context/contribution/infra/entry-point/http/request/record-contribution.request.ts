import { ApiProperty } from '@nestjs/swagger';
import { MAX_CONTRIBUTION_AMOUNT } from '../../../../domain/value-object/contribution-amount.value-object';

/**
 * RecordContributionRequest represents the HTTP request body to record how much a client contributed in a month.
 */
export class RecordContributionRequest {
    @ApiProperty({
        description:
            `The amount contributed, in Colombian pesos: a whole number from 1 to ${MAX_CONTRIBUTION_AMOUNT}. It ` +
            'replaces the amount the month had. To leave the month without contribution, delete it.',
        example: 50000,
    })
    amount!: number;
}
