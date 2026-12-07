import { Inject, Injectable, Logger } from '@nestjs/common';
import { SystemModule } from '../domain/system-module';
import { DEFAULT_SYSTEM_MODULES } from '../domain/default-system-modules';
import { SYSTEM_MODULE_REPOSITORY } from '../domain/port/system-module.repository';
import type { SystemModuleRepository } from '../domain/port/system-module.repository';

/**
 * SystemModuleApp orchestrates the system module use cases.
 */
@Injectable()
export class SystemModuleApp {
    private readonly _logger = new Logger(SystemModuleApp.name);

    /**
     * @param _repository - The repository used to persist and query system modules.
     */
    constructor(@Inject(SYSTEM_MODULE_REPOSITORY) private readonly _repository: SystemModuleRepository) {}

    /**
     * Finds every enabled module.
     * @returns The enabled modules.
     */
    public async getEnabled(): Promise<SystemModule[]> {
        return this._repository.getEnabled();
    }

    /**
     * Creates the default modules that do not exist yet, leaving existing ones untouched.
     */
    public async ensureDefaults(): Promise<void> {
        const modules = DEFAULT_SYSTEM_MODULES.map((module) =>
            SystemModule.register(module.name, module.icon, module.enabled),
        );
        await this._repository.createIfNotExists(modules);
        this._logger.log(`Default modules ensured: ${modules.map((module) => module.name.toString()).join(', ')}`);
    }
}
