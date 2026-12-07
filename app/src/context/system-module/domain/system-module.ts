import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { BooleanValueObject } from '@shared/domain/value-object/boolean.value-object';
import { SystemModuleNameValueObject } from './value-object/system-module-name.value-object';
import { SystemModuleIconValueObject } from './value-object/system-module-icon.value-object';

/**
 * SystemModule represents a functional area of the application (e.g. NATILLERA) that can be toggled on or off.
 * Clients build their navigation from the enabled modules.
 */
export class SystemModule {
    /**
     * @param _id - The unique identifier of the module.
     * @param _name - The name of the module, in uppercase English.
     * @param _icon - The icon key of the module.
     * @param _enabled - Whether the module is enabled.
     */
    constructor(
        private readonly _id: IdValueObject,
        private readonly _name: SystemModuleNameValueObject,
        private readonly _icon: SystemModuleIconValueObject,
        private readonly _enabled: BooleanValueObject,
    ) {}

    /**
     * Creates a SystemModule instance from existing data.
     */
    public static create(id: string, name: string, icon: string, enabled: boolean): SystemModule {
        return new SystemModule(
            new IdValueObject(id),
            SystemModuleNameValueObject.create(name),
            SystemModuleIconValueObject.create(icon),
            BooleanValueObject.create(enabled),
        );
    }

    /**
     * Registers a new SystemModule, generating its identifier.
     */
    public static register(name: string, icon: string, enabled: boolean): SystemModule {
        return new SystemModule(
            IdValueObject.generate(),
            SystemModuleNameValueObject.create(name),
            SystemModuleIconValueObject.create(icon),
            BooleanValueObject.create(enabled),
        );
    }

    get id(): IdValueObject {
        return this._id;
    }

    get name(): SystemModuleNameValueObject {
        return this._name;
    }

    get icon(): SystemModuleIconValueObject {
        return this._icon;
    }

    get enabled(): BooleanValueObject {
        return this._enabled;
    }
}
