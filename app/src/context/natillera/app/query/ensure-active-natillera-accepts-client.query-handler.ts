import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { EnsureActiveNatilleraAcceptsClientQuery } from './ensure-active-natillera-accepts-client.query';

/**
 * EnsureActiveNatilleraAcceptsClientQueryHandler handles the EnsureActiveNatilleraAcceptsClientQuery, delegating to
 * the NatilleraApp.
 */
@QueryHandler(EnsureActiveNatilleraAcceptsClientQuery)
export class EnsureActiveNatilleraAcceptsClientQueryHandler implements IQueryHandler<EnsureActiveNatilleraAcceptsClientQuery> {
    /**
     * @param _natilleraApp - The application service used to query natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the query.
     * @param query - The query carrying the identifier of the client.
     * @throws Exception (409) if the client could not join the active natillera.
     */
    public async execute(query: EnsureActiveNatilleraAcceptsClientQuery): Promise<void> {
        await this._natilleraApp.ensureActiveAcceptsClient(query.clientId, query.holderId);
    }
}
