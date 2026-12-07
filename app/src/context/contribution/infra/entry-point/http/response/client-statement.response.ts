import { ApiProperty } from '@nestjs/swagger';
import type { ClientStatement } from '../../../../app/contribution.app';
import { MonthlyContributionResponse } from './contribution.response';

/**
 * StatementNatilleraResponse represents the natillera of a client statement.
 */
export class StatementNatilleraResponse {
    @ApiProperty({ description: 'The identifier of the natillera.', example: 'b3d9f1e2-...' })
    id!: string;

    @ApiProperty({ description: 'The year the natillera runs.', example: 2026 })
    year!: number;

    @ApiProperty({ description: 'Whether the natillera is ACTIVE or FINISHED.', example: 'ACTIVE' })
    status!: string;

    @ApiProperty({
        description: 'The minimum contribution each member pays every month, in Colombian pesos.',
        example: 50000,
    })
    minimumMonthlyContribution!: number;
}

/**
 * StatementClientResponse represents the client of a client statement.
 */
export class StatementClientResponse {
    @ApiProperty({ description: 'The identifier of the client.', example: 'c4e0a2f3-...' })
    id!: string;

    @ApiProperty({ description: 'The name of the client.', example: 'María Gómez' })
    name!: string;

    @ApiProperty({
        description: 'The phone number of the client, with only its digits and an optional leading +.',
        example: '3001234567',
        nullable: true,
        type: String,
    })
    phone!: string | null;
}

/**
 * ClientStatementResponse represents what a client contributed to a natillera, month by month.
 */
export class ClientStatementResponse {
    @ApiProperty({ description: 'The natillera.', type: StatementNatilleraResponse })
    natillera!: StatementNatilleraResponse;

    @ApiProperty({ description: 'The client.', type: StatementClientResponse })
    client!: StatementClientResponse;

    @ApiProperty({
        description: 'The contributions of the client, ordered by month. Months without contribution are left out.',
        type: MonthlyContributionResponse,
        isArray: true,
    })
    contributions!: MonthlyContributionResponse[];

    /**
     * Creates a ClientStatementResponse from a client statement.
     * @param statement - What the client contributed to the natillera.
     */
    public static fromDomain({ natillera, client, contributions }: ClientStatement): ClientStatementResponse {
        const response = new ClientStatementResponse();
        response.natillera = Object.assign(new StatementNatilleraResponse(), {
            id: natillera.id,
            year: natillera.year,
            status: natillera.status,
            minimumMonthlyContribution: natillera.minimumMonthlyContribution,
        });
        response.client = Object.assign(new StatementClientResponse(), {
            id: client.id,
            name: client.name,
            phone: client.phone,
        });
        response.contributions = contributions.map((contribution) =>
            MonthlyContributionResponse.fromDomain(contribution),
        );
        return response;
    }
}
