import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { RoleApp } from '../role.app';
import { EnsureRoleExistsQuery } from './ensure-role-exists.query';

/**
 * EnsureRoleExistsQueryHandler handles the EnsureRoleExistsQuery, delegating to the RoleApp use case.
 */
@QueryHandler(EnsureRoleExistsQuery)
export class EnsureRoleExistsQueryHandler implements IQueryHandler<EnsureRoleExistsQuery> {
    /**
     * @param _roleApp - The application service used to check roles.
     */
    constructor(private readonly _roleApp: RoleApp) {}

    /**
     * Executes the query, failing when the role is not valid.
     * @param query - The query carrying the name of the role.
     */
    public execute(query: EnsureRoleExistsQuery): Promise<void> {
        return Promise.resolve().then(() => this._roleApp.ensureExists(query.name));
    }
}
