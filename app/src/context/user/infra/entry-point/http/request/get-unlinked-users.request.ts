import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * GetUnlinkedUsersRequest represents the query string to look for the users that are not linked to a client.
 */
export class GetUnlinkedUsersRequest {
    @ApiPropertyOptional({
        description: 'Text the name (ignoring case and accents) or the email must contain.',
        example: 'maria',
    })
    search?: string;
}
