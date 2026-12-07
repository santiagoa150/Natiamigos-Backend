import { HttpStatus } from '@nestjs/common';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { Exception } from '@shared/domain/error/exception';
import { SystemModuleErrorMessages } from '../error/system-module-error.constant';

const NAME_REGEX = /^[A-Z]+(_[A-Z]+)*$/;

/**
 * SystemModuleNameValueObject encapsulates the name of a system module: an English word (or words joined by "_")
 * in uppercase, such as "NATILLERA". The name is also the stable key clients use to identify the module.
 */
export class SystemModuleNameValueObject extends StringValueObject {
    /**
     * Creates a new instance of SystemModuleNameValueObject with the provided value.
     * @param value - The module name to be encapsulated.
     */
    public static create(value: string): SystemModuleNameValueObject {
        SystemModuleNameValueObject.validate(value);
        return new SystemModuleNameValueObject(value);
    }

    /**
     * Validates that the given value is an uppercase module name.
     * @param value - The module name to validate.
     */
    public static validate(value: string): void {
        if (!NAME_REGEX.test(value)) {
            throw new Exception(SystemModuleErrorMessages.invalidName(value), HttpStatus.BAD_REQUEST);
        }
    }
}
