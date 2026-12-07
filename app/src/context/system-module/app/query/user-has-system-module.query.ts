import { IQuery } from '@nestjs/cqrs';

/**
 * UserHasSystemModuleQuery asks whether a user can use a system module: the module is enabled and the user's role
 * grants it.
 */
export class UserHasSystemModuleQuery implements IQuery {
    /**
     * @param userId - The unique identifier of the user.
     * @param moduleName - The name of the module, e.g. "NATILLERA".
     */
    constructor(
        public readonly userId: string,
        public readonly moduleName: string,
    ) {}
}
