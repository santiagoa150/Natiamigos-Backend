import { CanActivate, ExecutionContext, HttpStatus, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { SystemModuleErrorMessages } from '../../../domain/error/system-module-error.constant';
import { UserHasSystemModuleQuery } from '../../../app/query/user-has-system-module.query';

const REQUIRED_SYSTEM_MODULES = 'requiredSystemModules';

/**
 * RequireSystemModule marks a route as usable only by users whose role grants at least one of the given modules.
 * Use it with `@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)`, in that order. On a method it replaces the
 * modules required by its class.
 * @param moduleNames - The names of the modules, e.g. "NATILLERA"; any of them is enough.
 */
export const RequireSystemModule = (...moduleNames: string[]): MethodDecorator & ClassDecorator =>
    SetMetadata(REQUIRED_SYSTEM_MODULES, moduleNames);

/**
 * SystemModuleAccessGuard lets a request through only if the authenticated user can use one of the modules required
 * by `@RequireSystemModule`: the module is enabled and the user's role grants it. It must run after the JwtAuthGuard.
 */
@Injectable()
export class SystemModuleAccessGuard implements CanActivate {
    /**
     * @param _reflector - Reads the module required by the route.
     * @param _queryBus - The query bus used to ask the system-module context.
     */
    constructor(
        private readonly _reflector: Reflector,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * @inheritDoc
     */
    public async canActivate(context: ExecutionContext): Promise<boolean> {
        const moduleNames = this._reflector.getAllAndOverride<string[] | undefined>(REQUIRED_SYSTEM_MODULES, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (!moduleNames || moduleNames.length === 0) {
            return true;
        }

        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const hasModule = await this._queryBus.execute<UserHasSystemModuleQuery, boolean>(
            new UserHasSystemModuleQuery(request.user.sub, moduleNames),
        );
        if (!hasModule) {
            throw new Exception(SystemModuleErrorMessages.moduleAccessDenied(moduleNames), HttpStatus.FORBIDDEN);
        }
        return true;
    }
}
