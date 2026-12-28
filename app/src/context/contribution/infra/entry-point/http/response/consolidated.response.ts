import { ApiProperty } from '@nestjs/swagger';
import type { Consolidated, ConsolidatedClient } from '../../../../app/contribution.app';
import { ClientHolderResponse, HOLDER_PROPERTY } from './client-holder.response';
import { MonthlyContributionResponse } from './contribution.response';

/**
 * ConsolidatedClientResponse represents a client of the natillera with its contributions.
 */
export class ConsolidatedClientResponse {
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

    @ApiProperty(HOLDER_PROPERTY)
    holder!: ClientHolderResponse | null;

    @ApiProperty({
        description: 'The contributions of the client, by month. Months without contribution are left out.',
        type: MonthlyContributionResponse,
        isArray: true,
    })
    contributions!: MonthlyContributionResponse[];

    /**
     * Creates a ConsolidatedClientResponse from a client of the consolidated.
     * @param consolidatedClient - The client and its contributions.
     */
    public static fromDomain({ client, contributions }: ConsolidatedClient): ConsolidatedClientResponse {
        const response = new ConsolidatedClientResponse();
        response.id = client.id;
        response.name = client.name;
        response.phone = client.phone;
        response.holder = ClientHolderResponse.from(client.holder);
        response.contributions = contributions.map((contribution) =>
            MonthlyContributionResponse.fromDomain(contribution),
        );
        return response;
    }
}

/**
 * ConsolidatedResponse represents the contributions of every client of a natillera in the HTTP response body.
 */
export class ConsolidatedResponse {
    @ApiProperty({ description: 'The identifier of the natillera.', example: 'b3d9f1e2-...' })
    natilleraId!: string;

    @ApiProperty({
        description:
            'Every client of the natillera, ordered by name with each dependent right below its holder, with its ' +
            'contributions.',
        type: ConsolidatedClientResponse,
        isArray: true,
    })
    clients!: ConsolidatedClientResponse[];

    /**
     * Creates a ConsolidatedResponse from the consolidated of a natillera.
     * @param consolidated - The contributions of every client of the natillera.
     */
    public static fromDomain(consolidated: Consolidated): ConsolidatedResponse {
        const response = new ConsolidatedResponse();
        response.natilleraId = consolidated.natilleraId;
        response.clients = consolidated.clients.map((client) => ConsolidatedClientResponse.fromDomain(client));
        return response;
    }
}
