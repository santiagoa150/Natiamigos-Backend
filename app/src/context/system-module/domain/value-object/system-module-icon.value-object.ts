import { HttpStatus } from '@nestjs/common';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { Exception } from '@shared/domain/error/exception';
import { SystemModuleErrorMessages } from '../error/system-module-error.constant';

const ICON_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * SystemModuleIconValueObject encapsulates the icon of a system module: a kebab-case key, such as "wallet",
 * that clients resolve against their own icon set.
 */
export class SystemModuleIconValueObject extends StringValueObject {
    /**
     * Creates a new instance of SystemModuleIconValueObject with the provided value.
     * @param value - The icon key to be encapsulated.
     */
    public static create(value: string): SystemModuleIconValueObject {
        SystemModuleIconValueObject.validate(value);
        return new SystemModuleIconValueObject(value);
    }

    /**
     * Validates that the given value is a kebab-case icon key.
     * @param value - The icon key to validate.
     */
    public static validate(value: string): void {
        if (!ICON_REGEX.test(value)) {
            throw new Exception(SystemModuleErrorMessages.invalidIcon(value), HttpStatus.BAD_REQUEST);
        }
    }
}
