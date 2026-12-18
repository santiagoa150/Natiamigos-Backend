import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { RoleName } from '../../../../../role/domain/value-object/role-name.value-object';

/**
 * RegisterUserRequest represents the HTTP request body to register a new user.
 */
export class RegisterUserRequest {
    @ApiProperty({
        description: 'The name of the user.',
        example: 'John Doe',
    })
    @IsString()
    @IsNotEmpty()
    name!: string;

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

    @ApiProperty({
        description: 'The role of the user, which determines the modules it can use.',
        enum: RoleName,
        example: RoleName.CLIENT,
    })
    @IsString()
    @IsNotEmpty()
    role!: string;
}
