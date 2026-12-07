import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NatilleraApp } from '../natillera.app';
import { Natillera } from '../../domain/natillera';
import { GetNatillerasQuery } from './get-natilleras.query';

/**
 * GetNatillerasQueryHandler handles the GetNatillerasQuery, delegating to the NatilleraApp.
 */
@QueryHandler(GetNatillerasQuery)
export class GetNatillerasQueryHandler implements IQueryHandler<GetNatillerasQuery> {
    /**
     * @param _natilleraApp - The application service used to query natilleras.
     */
    constructor(private readonly _natilleraApp: NatilleraApp) {}

    /**
     * Executes the query, returning every natillera.
     * @returns The natilleras, from the most recent year to the oldest.
     */
    public async execute(): Promise<Natillera[]> {
        return this._natilleraApp.getAll();
    }
}
