import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { ApiTags } from '@nestjs/swagger';
import { Exception } from '@shared/domain/error/exception';
import { GetHealthQuery } from '../../../app/query/get-health.query';
import { Health } from '../../../domain/health';
import { HealthErrorMessages } from '../../../domain/error/health-error.constant';
import { HealthResponse } from './response/health.response';
import { ApiGetHealth } from './swagger/get-health.swagger';

/**
 * HealthController exposes the health check of the API. It is public: it needs neither an API key nor a token.
 */
@ApiTags('Health')
@Controller('health')
export class HealthController {
    /**
     * @param _queryBus - The query bus used to dispatch the health query.
     */
    constructor(private readonly _queryBus: QueryBus) {}

    /**
     * Tells whether the API can serve requests.
     * @throws Exception 503 when the database does not answer.
     */
    @Get()
    @HttpCode(HttpStatus.OK)
    @ApiGetHealth()
    public async get(): Promise<HealthResponse> {
        const health = await this._queryBus.execute<GetHealthQuery, Health>(new GetHealthQuery());
        if (!health.healthy) {
            throw new Exception(HealthErrorMessages.unhealthy(), HttpStatus.SERVICE_UNAVAILABLE);
        }
        return HealthResponse.fromDomain(health);
    }
}
