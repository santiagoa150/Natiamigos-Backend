import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { CRYPTO_REPOSITORY } from '@shared/domain/port/crypto.repository';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import { User } from '../domain/user';
import { USER_REPOSITORY } from '../domain/port/user.repository';
import type { UserRepository } from '../domain/port/user.repository';
import { UserErrorMessages } from '../domain/error/user-error.constant';
import { PasswordValueObject } from '../domain/value-object/password.value-object';
import { EmailValueObject } from '../domain/value-object/email.value-object';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { RoleNameValueObject } from '../../role/domain/value-object/role-name.value-object';

/**
 * UserApp orchestrates the user use cases.
 */
@Injectable()
export class UserApp {
    private readonly _logger = new Logger(UserApp.name);

    /**
     * @param _repository - The repository used to persist and query users.
     * @param _cryptoRepository - The repository used to hash sensitive values, such as passwords.
     */
    constructor(
        @Inject(USER_REPOSITORY) private readonly _repository: UserRepository,
        @Inject(CRYPTO_REPOSITORY) private readonly _cryptoRepository: CryptoRepository,
    ) {}

    /**
     * Registers a new user, validating its data through the domain and ensuring its email is not already in use.
     * @param name - The name of the user.
     * @param email - The email of the user.
     * @param password - The password of the user.
     * @param role - The role of the user.
     * @returns The newly registered user.
     */
    public async register(name: string, email: string, password: string, role: string): Promise<User> {
        PasswordValueObject.validate(password);
        RoleNameValueObject.validate(role);
        const hashedPassword = await this._cryptoRepository.hash(password);
        const user = User.register(name, email, hashedPassword, role);

        const existingUser = await this._repository.getByEmail(user.email);
        if (existingUser) {
            throw new Exception(UserErrorMessages.emailAlreadyExists(user.email.toString()), HttpStatus.CONFLICT);
        }

        await this._repository.create(user);
        this._logger.log(`User registered with email: ${user.email.toString()} and role: ${user.role.toString()}`);
        return user;
    }

    /**
     * Finds a user by its email.
     * @param email - The email of the user.
     * @returns The matching user, or null if none was found.
     */
    public async getByEmail(email: string): Promise<User | null> {
        return this._repository.getByEmail(EmailValueObject.create(email));
    }

    /**
     * Finds a user by its unique identifier.
     * @param id - The unique identifier of the user.
     * @returns The matching user, or null if none was found.
     */
    public async getById(id: string): Promise<User | null> {
        return this._repository.getById(new IdValueObject(id));
    }
}
