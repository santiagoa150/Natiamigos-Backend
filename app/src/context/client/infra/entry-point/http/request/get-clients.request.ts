import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@shared/domain/pagination/pagination';

/**
 * GetClientsRequest represents the query string to list the clients.
 */
export class GetClientsRequest {
    @ApiPropertyOptional({ description: 'The page number, starting at 1.', example: 1, default: 1, type: Number })
    @Type(() => Number)
    page?: number;

    @ApiPropertyOptional({
        description: `How many clients each page has, from 1 to ${MAX_PAGE_SIZE}.`,
        example: DEFAULT_PAGE_SIZE,
        default: DEFAULT_PAGE_SIZE,
        type: Number,
    })
    @Type(() => Number)
    pageSize?: number;

    @ApiPropertyOptional({
        description: 'Text the name (ignoring case and accents) or the phone number must contain.',
        example: 'maria',
    })
    search?: string;

    @ApiPropertyOptional({
        description: 'Only the clients that take part in the natillera with this identifier.',
        example: 'b3d9f1e2-...',
    })
    natilleraId?: string;
}
