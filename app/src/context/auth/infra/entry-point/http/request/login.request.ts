import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

/**
 * LoginRequest represents the HTTP request body to log in a user.
 */
export class LoginRequest {
    @ApiProperty({
        description: 'The email of the user.',
        example: 'john.doe@example.com',
    })
    @IsString()
    @IsNotEmpty()
    email!: string;

    @ApiProperty({
        description: 'The password of the user.',
        example: 'P@ssw0rd!',
    })
    @IsString()
    @IsNotEmpty()
    password!: string;

    @ApiPropertyOptional({
        description:
            'When true, the refresh token cookie persists until the session expires; otherwise it ends with the ' +
            'browser session.',
        example: false,
        default: false,
    })
    @IsOptional()
    @IsBoolean()
    rememberMe?: boolean;
}
