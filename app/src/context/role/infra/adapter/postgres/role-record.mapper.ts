import { Role } from '../../../domain/role';
import { RoleRecord } from './role.entity';

/**
 * RoleRecordMapper converts between the Role domain entity and its persistence representation.
 */
export class RoleRecordMapper {
    /**
     * Creates a Role domain entity from a RoleRecord loaded with its modules, ordering them by position.
     * @param record - The RoleRecord to convert.
     * @returns The resulting Role domain entity.
     */
    public create(record: RoleRecord): Role {
        return Role.create(
            record.id,
            record.name,
            record.allModules,
            [...(record.modules ?? [])]
                .sort((first, second) => first.position - second.position)
                .map((roleModule) => roleModule.moduleName),
            record.defaultModule,
        );
    }

    /**
     * Normalizes a Role domain entity into its RoleRecord representation, without its modules.
     * @param domain - The Role domain entity to convert.
     * @returns The resulting RoleRecord.
     */
    public normalize(domain: Role): RoleRecord {
        const record = new RoleRecord();
        record.id = domain.id.toString();
        record.name = domain.name.toString();
        record.allModules = domain.allModules.toBoolean();
        record.defaultModule = domain.defaultModule?.toString() ?? null;
        return record;
    }
}
