import { ApiProperty } from '@nestjs/swagger';

/**
 * LoginResponse represents the HTTP response body returned after a successful login.
 * The refresh token is not part of the body: it is set as an httpOnly cookie.
 */
export class LoginResponse {
    @ApiProperty({
        description: 'The access token used to authenticate subsequent requests.',
        example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMifQ.abc123',
    })
    accessToken!: string;
}
