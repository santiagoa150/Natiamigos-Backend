import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { BooleanValueObject } from '@shared/domain/value-object/boolean.value-object';
import { ArrayValueObject } from '@shared/domain/value-object/array.value-object';
import { RoleNameValueObject } from './value-object/role-name.value-object';

/**
 * Role groups the system modules a user is allowed to use. A role either grants every module
 * (including the ones added in the future) or only the modules listed by name.
 */
export class Role {
    /**
     * @param _id - The unique identifier of the role.
     * @param _name - The name of the role.
     * @param _allModules - Whether the role grants every module, regardless of `_modules`.
     * @param _modules - The names of the modules granted by the role when it does not grant all of them.
     */
    constructor(
        private readonly _id: IdValueObject,
        private readonly _name: RoleNameValueObject,
        private readonly _allModules: BooleanValueObject,
        private readonly _modules: ArrayValueObject<string>,
    ) {}

    /**
     * Creates a Role instance from existing data.
     */
    public static create(id: string, name: string, allModules: boolean, modules: string[]): Role {
        return new Role(
            new IdValueObject(id),
            RoleNameValueObject.create(name),
            BooleanValueObject.create(allModules),
            ArrayValueObject.create(modules),
        );
    }

    /**
     * Registers a new Role, generating its identifier.
     */
    public static register(name: string, allModules: boolean, modules: string[]): Role {
        return new Role(
            IdValueObject.generate(),
            RoleNameValueObject.create(name),
            BooleanValueObject.create(allModules),
            ArrayValueObject.create(modules),
        );
    }

    /**
     * Whether the role grants access to the module with the given name.
     * @param moduleName - The name of the module.
     */
    public grants(moduleName: string): boolean {
        return this._allModules.toBoolean() || this._modules.toArray().includes(moduleName);
    }

    get id(): IdValueObject {
        return this._id;
    }

    get name(): RoleNameValueObject {
        return this._name;
    }

    get allModules(): BooleanValueObject {
        return this._allModules;
    }

    get modules(): ArrayValueObject<string> {
        return this._modules;
    }
}
