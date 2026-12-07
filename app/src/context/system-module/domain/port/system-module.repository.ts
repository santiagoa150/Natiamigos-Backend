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
}
