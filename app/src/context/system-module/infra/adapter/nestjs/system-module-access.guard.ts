import { CanActivate, ExecutionContext, HttpStatus, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { SystemModuleErrorMessages } from '../../../domain/error/system-module-error.constant';
import { UserHasSystemModuleQuery } from '../../../app/query/user-has-system-module.query';

const REQUIRED_SYSTEM_MODULE = 'requiredSystemModule';

/**
 * RequireSystemModule marks a route as usable only by users whose role grants the given module.
 * Use it with `@UseGuards(JwtAuthGuard, SystemModuleAccessGuard)`, in that order.
 * @param moduleName - The name of the module, e.g. "NATILLERA".
 */
export const RequireSystemModule = (moduleName: string): MethodDecorator & ClassDecorator =>
    SetMetadata(REQUIRED_SYSTEM_MODULE, moduleName);

/**
 * SystemModuleAccessGuard lets a request through only if the authenticated user can use the module required by
 * `@RequireSystemModule`: the module is enabled and the user's role grants it. It must run after the JwtAuthGuard.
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
        const moduleName = this._reflector.getAllAndOverride<string | undefined>(REQUIRED_SYSTEM_MODULE, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (!moduleName) {
            return true;
        }

        const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
        const hasModule = await this._queryBus.execute<UserHasSystemModuleQuery, boolean>(
            new UserHasSystemModuleQuery(request.user.sub, moduleName),
        );
        if (!hasModule) {
            throw new Exception(SystemModuleErrorMessages.moduleAccessDenied(moduleName), HttpStatus.FORBIDDEN);
        }
        return true;
    }
}
