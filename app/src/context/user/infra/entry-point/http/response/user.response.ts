import { ApiProperty } from '@nestjs/swagger';
import { User } from '../../../../domain/user';

/**
 * UserResponse represents a user in the HTTP response body: who it is, without its credentials, role or status.
 */
export class UserResponse {
    @ApiProperty({ description: 'The unique identifier of the user.', example: 'a1c2e3f4-...' })
    id!: string;

    @ApiProperty({ description: 'The name of the user.', example: 'María Gómez' })
    name!: string;

    @ApiProperty({ description: 'The email of the user.', example: 'maria.gomez@example.com' })
    email!: string;

    /**
     * Creates a UserResponse from a User domain entity.
     * @param user - The domain entity to convert.
     */
    public static fromDomain(user: User): UserResponse {
        const response = new UserResponse();
        response.id = user.id.toString();
        response.name = user.name.toString();
        response.email = user.email.toString();
        return response;
    }
}
