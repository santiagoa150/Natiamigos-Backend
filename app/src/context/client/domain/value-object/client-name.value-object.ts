import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { ClientErrorMessages } from '../error/client-error.constant';

const MIN_LENGTH = 2;
const MAX_LENGTH = 100;

/**
 * ClientNameValueObject encapsulates the name of a client, without surrounding or repeated spaces.
 */
export class ClientNameValueObject extends StringValueObject {
    /**
     * Creates a new instance of ClientNameValueObject, trimming the name and collapsing its inner spaces.
     * @param value - The name to be encapsulated.
     * @throws Exception (400) if the name is not a text between 2 and 100 characters.
     */
    public static create(value: string): ClientNameValueObject {
        if (typeof value !== 'string') {
            throw new Exception(ClientErrorMessages.invalidName(value, MIN_LENGTH, MAX_LENGTH), HttpStatus.BAD_REQUEST);
        }
        const name = value.trim().replace(/\s+/g, ' ');
        if (name.length < MIN_LENGTH || name.length > MAX_LENGTH) {
            throw new Exception(ClientErrorMessages.invalidName(value, MIN_LENGTH, MAX_LENGTH), HttpStatus.BAD_REQUEST);
        }
        return new ClientNameValueObject(name);
    }
}
