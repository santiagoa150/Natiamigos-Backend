import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { SystemModuleApp } from '../../../app/system-module.app';

/**
 * SystemModuleSeeder makes sure the default modules exist every time the application starts.
 */
@Injectable()
export class SystemModuleSeeder implements OnApplicationBootstrap {
    /**
     * @param _systemModuleApp - The application service used to create the default modules.
     */
    constructor(private readonly _systemModuleApp: SystemModuleApp) {}

    /**
     * @inheritDoc
     */
    public async onApplicationBootstrap(): Promise<void> {
        await this._systemModuleApp.ensureDefaults();
    }
}
