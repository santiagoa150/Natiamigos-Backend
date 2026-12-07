import { IQuery } from '@nestjs/cqrs';

/**
 * UserHasSystemModuleQuery asks whether a user can use at least one of the given system modules: the module is
 * enabled and the user's role grants it.
 */
export class UserHasSystemModuleQuery implements IQuery {
    /**
     * @param userId - The unique identifier of the user.
     * @param moduleNames - The names of the modules, e.g. ["NATILLERA"]; any of them is enough.
     */
    constructor(
        public readonly userId: string,
        public readonly moduleNames: readonly string[],
    ) {}
}
