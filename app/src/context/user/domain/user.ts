import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { EmailValueObject } from './value-object/email.value-object';
import { PasswordValueObject } from './value-object/password.value-object';
import { UserStatusValueObject } from './value-object/user-status.value-object';

/**
 * User represents a user in the domain model. A user, whatever its role, can be linked to the client it is, to see its
 * own contributions.
 */
export class User {
    /**
     * @param _id - The unique identifier of the user.
     * @param _name - The name of the user.
     * @param _email - The email of the user.
     * @param _password - The password of the user.
     * @param _status - The status of the user.
     * @param _role - The name of the role of the user, which determines the modules it can use. The role is owned by the
     * role context, so it is referenced by its name, which the role context validates on registration.
     * @param _clientId - The identifier of the client the user is, or null when it is not linked to one. The client is
     * owned by the client context, so it is referenced by its identifier.
     */
    constructor(
        private readonly _id: IdValueObject,
        private readonly _name: StringValueObject,
        private readonly _email: EmailValueObject,
        private readonly _password: PasswordValueObject,
        private readonly _status: UserStatusValueObject,
        private readonly _role: StringValueObject,
        private _clientId: IdValueObject | null = null,
    ) {}

    /**
     * Creates a new User instance.
     */
    public static create(
        id: string,
        name: string,
        email: string,
        password: string,
        status: string,
        role: string,
        clientId: string | null = null,
    ): User {
        return new User(
            IdValueObject.create(id),
            StringValueObject.create(name),
            EmailValueObject.create(email),
            PasswordValueObject.create(password),
            UserStatusValueObject.create(status),
            StringValueObject.create(role),
            clientId === null ? null : new IdValueObject(clientId),
        );
    }

    /**
     * Registers a new User, generating its identifier and setting it as ACTIVE. It is not linked to a client yet.
     */
    public static register(name: string, email: string, password: string, role: string): User {
        return new User(
            IdValueObject.generate(),
            StringValueObject.create(name),
            EmailValueObject.create(email),
            PasswordValueObject.create(password),
            UserStatusValueObject.createActive(),
            StringValueObject.create(role),
        );
    }

    get id(): IdValueObject {
        return this._id;
    }

    get name(): StringValueObject {
        return this._name;
    }

    get email(): EmailValueObject {
        return this._email;
    }

    get password(): PasswordValueObject {
        return this._password;
    }

    get status(): UserStatusValueObject {
        return this._status;
    }

    get role(): StringValueObject {
        return this._role;
    }

    get clientId(): IdValueObject | null {
        return this._clientId;
    }

    /**
     * Links the user to the client it is. Whether the user or the client is already linked is checked by the use case,
     * which also knows whether the client exists.
     * @param clientId - The identifier of the client.
     */
    public linkTo(clientId: string): void {
        this._clientId = new IdValueObject(clientId);
    }
}
