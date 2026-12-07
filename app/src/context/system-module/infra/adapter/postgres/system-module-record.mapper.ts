import { SystemModule } from '../../../domain/system-module';
import { SystemModuleRecord } from './system-module.entity';

/**
 * SystemModuleRecordMapper converts between the SystemModule domain entity and its persistence representation.
 */
export class SystemModuleRecordMapper {
    /**
     * Creates a SystemModule domain entity from a SystemModuleRecord.
     * @param record - The SystemModuleRecord to convert.
     * @returns The resulting SystemModule domain entity.
     */
    public create(record: SystemModuleRecord): SystemModule {
        return SystemModule.create(record.id, record.name, record.icon, record.enabled);
    }

    /**
     * Normalizes a SystemModule domain entity into its SystemModuleRecord representation.
     * @param domain - The SystemModule domain entity to convert.
     * @returns The resulting SystemModuleRecord.
     */
    public normalize(domain: SystemModule): SystemModuleRecord {
        const record = new SystemModuleRecord();
        record.id = domain.id.toString();
        record.name = domain.name.toString();
        record.icon = domain.icon.toString();
        record.enabled = domain.enabled.toBoolean();
        return record;
    }
}
