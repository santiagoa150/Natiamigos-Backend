import { applyDecorators } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { HttpSuccessfulResponse } from '@shared/infra/entry-point/http/http-successful.response';
import { REFRESH_TOKEN_COOKIE } from '../../../adapter/nestjs/refresh-token.cookie';

/**
 * ApiLogout bundles all the Swagger decorators for the logout endpoint.
 */
export function ApiLogout(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary: 'Logs out the current session.',
            description:
                `Ends the session of the httpOnly "${REFRESH_TOKEN_COOKIE}" cookie, whose access tokens stop working ` +
                'at once, and clears the cookie. Without a cookie, or with one of an ended session, it only clears it.',
        }),
        ApiOkResponse({ description: 'The session was closed successfully.', type: HttpSuccessfulResponse }),
    );
}
