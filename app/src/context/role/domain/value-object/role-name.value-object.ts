import { HttpStatus } from '@nestjs/common';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { Exception } from '@shared/domain/error/exception';
import { RoleErrorMessages } from '../error/role-error.constant';

/**
 * RoleName enumerates the roles a user can have.
 */
export enum RoleName {
    ADMIN = 'ADMIN',
    OWNER = 'OWNER',
    CLIENT = 'CLIENT',
}

/**
 * RoleNameValueObject encapsulates the name of a role, which is also its stable key.
 */
export class RoleNameValueObject extends StringValueObject {
    /**
     * Creates a new instance of RoleNameValueObject with the provided value.
     * @param value - The role name to be encapsulated.
     */
    public static create(value: string): RoleNameValueObject {
        RoleNameValueObject.validate(value);
        return new RoleNameValueObject(value);
    }

    /**
     * Validates that the given value is one of the valid role names.
     * @param value - The role name to validate.
     */
    public static validate(value: string): void {
        if (!Object.values(RoleName).includes(value as RoleName)) {
            throw new Exception(
                RoleErrorMessages.invalidName(String(value), Object.values(RoleName)),
                HttpStatus.BAD_REQUEST,
            );
        }
    }
}
