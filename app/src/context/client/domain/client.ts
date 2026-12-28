import { HttpStatus } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { ClientErrorCodes, ClientErrorMessages } from './error/client-error.constant';
import { ClientNameValueObject } from './value-object/client-name.value-object';
import { PhoneValueObject } from './value-object/phone.value-object';

/**
 * Client is a person who takes part in the natilleras: each natillera chooses the clients that join it.
 *
 * A client can depend on another one, its holder: for example, a mother who keeps her natillera and her son's. A
 * dependent behaves as any client, but it cannot be linked to a user (its holder's user sees its contributions), it
 * takes part in a natillera only together with its holder, and it cannot have dependents of its own.
 */
export class Client {
    /**
     * @param _id - The unique identifier of the client.
     * @param _name - The name of the client.
     * @param _phone - The phone number of the client, or null if it was not given.
     * @param _holderId - The identifier of the client it depends on, or null when it depends on no one.
     */
    constructor(
        private readonly _id: IdValueObject,
        private _name: ClientNameValueObject,
        private _phone: PhoneValueObject | null,
        private _holderId: IdValueObject | null = null,
    ) {}

    /**
     * Creates a Client instance from existing data.
     */
    public static create(id: string, name: string, phone: string | null, holderId: string | null = null): Client {
        return new Client(
            new IdValueObject(id),
            ClientNameValueObject.create(name),
            phone === null ? null : PhoneValueObject.create(phone),
            holderId === null ? null : new IdValueObject(holderId),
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

    /**
     * Makes the client depend on a holder. Whether the client has dependents of its own, a user or natilleras without
     * the holder is known outside the client, so it is checked by whoever calls this.
     * @param holder - The client it depends on from now on.
     * @throws Exception (400, CLIENT_SELF_HOLDER) if the holder is the client itself.
     * @throws Exception (409, CLIENT_HOLDER_IS_DEPENDENT) if the holder depends on another client.
     */
    public dependOn(holder: Client): void {
        if (holder.id.toString() === this._id.toString()) {
            throw new Exception(
                ClientErrorMessages.selfHolder(this._id.toString()),
                HttpStatus.BAD_REQUEST,
                undefined,
                ClientErrorCodes.selfHolder,
            );
        }
        if (holder.isDependent) {
            throw new Exception(
                ClientErrorMessages.holderIsDependent(holder.id.toString()),
                HttpStatus.CONFLICT,
                undefined,
                ClientErrorCodes.holderIsDependent,
            );
        }
        this._holderId = holder.id;
    }

    /**
     * Makes the client depend on no one.
     */
    public becomeIndependent(): void {
        this._holderId = null;
    }

    /**
     * Whether the client depends on the client with the given identifier, or on no one when it is null.
     */
    public dependsOn(holderId: string | null): boolean {
        return (this._holderId?.toString() ?? null) === holderId;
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

    /** The identifier of the client it depends on, or null when it depends on no one. */
    get holderId(): IdValueObject | null {
        return this._holderId;
    }

    /** Whether the client depends on another one. */
    get isDependent(): boolean {
        return this._holderId !== null;
    }
}
