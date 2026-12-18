import { ApiProperty } from '@nestjs/swagger';
import type { DependencyStatus } from '../../../../domain/health';
import { Health } from '../../../../domain/health';

/**
 * HealthResponse represents the health of a healthy API in the HTTP response body.
 */
export class HealthResponse {
    @ApiProperty({ description: 'The state of the API.', example: 'ok' })
    status!: 'ok';

    @ApiProperty({ description: 'Whether the PostgreSQL database answers.', example: 'up' })
    database!: DependencyStatus;

    /**
     * Creates a HealthResponse from the Health of the API.
     * @param health - The health of the API, which must be healthy.
     */
    public static fromDomain(health: Health): HealthResponse {
        const response = new HealthResponse();
        response.status = 'ok';
        response.database = health.database;
        return response;
    }
}
