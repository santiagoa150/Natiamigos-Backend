import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { GetActiveNatilleraSummaryQuery } from './get-active-natillera-summary.query';
import type { NatilleraSummary } from './get-natillera-summary.query';

/**
 * GetActiveNatilleraSummaryQueryHandler handles the GetActiveNatilleraSummaryQuery, delegating to the NatilleraApp.
 */
@QueryHandler(GetActiveNatilleraSummaryQuery)
export class GetActiveNatilleraSummaryQueryHandler implements IQueryHandler<GetActiveNatilleraSummaryQuery> {
    /**
     * @param _natilleraApp - The application service used to query natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the query.
     * @returns The summary of the active natillera, or null if no natillera is active.
     */
    public async execute(): Promise<NatilleraSummary | null> {
        return this._natilleraApp.getActiveSummary();
    }
}
