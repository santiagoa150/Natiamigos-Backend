import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Exception response class for NestJS.
 */
export class ExceptionResponse {
    @ApiProperty({ description: 'The response status indicating success.', example: false })
    readonly success = false;

    @ApiProperty({ description: 'The ISO timestamp at which the error occurred.', example: new Date().toISOString() })
    timestamp: string = '';

    @ApiProperty({ description: 'The error message.', example: 'The request could not be processed.' })
    message: string = '';

    @ApiProperty({ description: 'The HTTP status code associated with the error.', example: 400 })
    statusCode: number = 500;

    @ApiPropertyOptional({
        description:
            'A stable code for errors the client must tell apart from others with the same status code. Only some ' +
            'errors have one.',
        example: 'CLIENT_HAS_CONTRIBUTIONS',
    })
    code?: string;
}
