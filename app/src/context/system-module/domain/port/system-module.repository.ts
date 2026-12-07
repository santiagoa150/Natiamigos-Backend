import { SystemModule } from '../system-module';

export const SYSTEM_MODULE_REPOSITORY = Symbol('SYSTEM_MODULE_REPOSITORY');

/**
 * SystemModuleRepository defines the persistence operations available for the SystemModule aggregate.
 */
export interface SystemModuleRepository {
    /**
     * Finds every enabled module.
     * @returns The enabled modules, ordered by name.
     */
    getEnabled(): Promise<SystemModule[]>;

    /**
     * Persists the given modules, skipping any whose name already exists.
     * @param modules - The modules to persist.
     */
    createIfNotExists(modules: SystemModule[]): Promise<void>;
}
