import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { BooleanValueObject } from '@shared/domain/value-object/boolean.value-object';
import { ArrayValueObject } from '@shared/domain/value-object/array.value-object';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { RoleNameValueObject } from './value-object/role-name.value-object';

/**
 * Role groups the system modules a user is allowed to use, in the order they are shown, and the module the
 * user lands on. A role either grants every module (including the ones added in the future) or only the
 * modules it lists.
 */
export class Role {
    /**
     * @param _id - The unique identifier of the role.
     * @param _name - The name of the role.
     * @param _allModules - Whether the role grants every module, not only the listed ones.
     * @param _modules - The names of the listed modules, in display order. When the role grants every module,
     * the list only sets the order: the modules not listed come after them, by name.
     * @param _defaultModule - The name of the module the user lands on, or null to use the first one.
     */
    constructor(
        private readonly _id: IdValueObject,
        private readonly _name: RoleNameValueObject,
        private readonly _allModules: BooleanValueObject,
        private readonly _modules: ArrayValueObject<string>,
        private readonly _defaultModule: StringValueObject | null,
    ) {}

    /**
     * Creates a Role instance from existing data.
     */
    public static create(
        id: string,
        name: string,
        allModules: boolean,
        modules: string[],
        defaultModule: string | null,
    ): Role {
        return new Role(
            new IdValueObject(id),
            RoleNameValueObject.create(name),
            BooleanValueObject.create(allModules),
            ArrayValueObject.create(modules),
            defaultModule === null ? null : StringValueObject.create(defaultModule),
        );
    }

    /**
     * Registers a new Role, generating its identifier.
     */
    public static register(name: string, allModules: boolean, modules: string[], defaultModule: string | null): Role {
        return new Role(
            IdValueObject.generate(),
            RoleNameValueObject.create(name),
            BooleanValueObject.create(allModules),
            ArrayValueObject.create(modules),
            defaultModule === null ? null : StringValueObject.create(defaultModule),
        );
    }

    /**
     * Whether the role grants access to the module with the given name.
     * @param moduleName - The name of the module.
     */
    public grants(moduleName: string): boolean {
        return this._allModules.toBoolean() || this._modules.toArray().includes(moduleName);
    }

    /**
     * Compares two modules by the order the role shows them in: the listed modules first, in their order,
     * then the rest by name. Usable as an `Array.prototype.sort` comparator.
     * @param first - The name of the first module.
     * @param second - The name of the second module.
     */
    public compareModules(first: string, second: string): number {
        const order = this._modules.toArray();
        const rank = (name: string): number => {
            const index = order.indexOf(name);
            return index === -1 ? order.length : index;
        };
        return rank(first) - rank(second) || first.localeCompare(second);
    }

    /**
     * Picks the module the user lands on among the ones available: the role's default module when it is
     * available, otherwise the first one.
     * @param available - The names of the available modules, already in display order.
     * @returns The name of the default module, or null when no module is available.
     */
    public defaultModuleAmong(available: string[]): string | null {
        const defaultModule = this._defaultModule?.toString();
        if (defaultModule !== undefined && available.includes(defaultModule)) {
            return defaultModule;
        }
        return available[0] ?? null;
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

    get defaultModule(): StringValueObject | null {
        return this._defaultModule;
    }
}
