import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { ClientNameValueObject } from './value-object/client-name.value-object';
import { PhoneValueObject } from './value-object/phone.value-object';

/**
 * Client is a person who takes part in the natilleras: each natillera chooses the clients that join it.
 */
export class Client {
    /**
     * @param _id - The unique identifier of the client.
     * @param _name - The name of the client.
     * @param _phone - The phone number of the client, or null if it was not given.
     */
    constructor(
        private readonly _id: IdValueObject,
        private _name: ClientNameValueObject,
        private _phone: PhoneValueObject | null,
    ) {}

    /**
     * Creates a Client instance from existing data.
     */
    public static create(id: string, name: string, phone: string | null): Client {
        return new Client(
            new IdValueObject(id),
            ClientNameValueObject.create(name),
            phone === null ? null : PhoneValueObject.create(phone),
        );
    }

    /**
     * Registers a new Client, generating its identifier. A missing or blank phone is left empty.
     */
    public static register(name: string, phone?: string | null): Client {
        return new Client(IdValueObject.generate(), ClientNameValueObject.create(name), Client.phoneOf(phone));
    }

    /**
     * Changes the name and the phone of the client. A missing or blank phone removes it.
     * @throws Exception (400) if the name or the phone are not valid; the client is left unchanged.
     */
    public update(name: string, phone?: string | null): void {
        const newName = ClientNameValueObject.create(name);
        const newPhone = Client.phoneOf(phone);
        this._name = newName;
        this._phone = newPhone;
    }

    private static phoneOf(phone: string | null | undefined): PhoneValueObject | null {
        const blank = phone === undefined || phone === null || (typeof phone === 'string' && phone.trim() === '');
        return blank ? null : PhoneValueObject.create(phone);
    }

    get id(): IdValueObject {
        return this._id;
    }

    get name(): ClientNameValueObject {
        return this._name;
    }

    get phone(): PhoneValueObject | null {
        return this._phone;
    }
}
