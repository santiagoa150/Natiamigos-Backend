import { Inject, Injectable, Logger, HttpStatus } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { CRYPTO_REPOSITORY } from '@shared/domain/port/crypto.repository';
import type { CryptoRepository } from '@shared/domain/port/crypto.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { EnsureRoleExistsQuery } from '../../role/app/query/ensure-role-exists.query';
import { User } from '../domain/user';
import { USER_REPOSITORY } from '../domain/port/user.repository';
import type { UserRepository } from '../domain/port/user.repository';
import { UserErrorMessages } from '../domain/error/user-error.constant';
import { PasswordValueObject } from '../domain/value-object/password.value-object';
import { EmailValueObject } from '../domain/value-object/email.value-object';
import type { UserSummary } from './query/get-user-summary.query';

/**
 * UserApp orchestrates the user use cases.
 */
@Injectable()
export class UserApp {
    private readonly _logger = new Logger(UserApp.name);

    /**
     * @param _repository - The repository used to persist and query users.
     * @param _cryptoRepository - The repository used to hash and compare sensitive values, such as passwords.
     * @param _queryBus - The query bus used to ask the role context whether a role exists.
     */
    constructor(
        @Inject(USER_REPOSITORY) private readonly _repository: UserRepository,
        @Inject(CRYPTO_REPOSITORY) private readonly _cryptoRepository: CryptoRepository,
        private readonly _queryBus: QueryBus,
    ) {}

    /**
     * Registers a new user, validating its data through the domain and ensuring its email is not already in use.
     * @param name - The name of the user.
     * @param email - The email of the user.
     * @param password - The password of the user.
     * @param role - The role of the user, which the role context validates.
     * @returns The newly registered user.
     * @throws Exception (400) if the password is weak, the role does not exist or other data is not valid.
     * @throws Exception (409) if the email is already in use.
     */
    public async register(name: string, email: string, password: string, role: string): Promise<User> {
        PasswordValueObject.validate(password);
        await this._queryBus.execute(new EnsureRoleExistsQuery(role));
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
     * Finds the summary of a user, for other contexts.
     * @param id - The unique identifier of the user.
     * @returns The summary of the user, or null if none was found.
     */
    public async getSummary(id: string): Promise<UserSummary | null> {
        const user = await this._repository.getById(new IdValueObject(id));
        return user ? this.summaryOf(user) : null;
    }

    /**
     * Checks whether an email and a password belong to a user, comparing the password with the stored hash.
     * @param email - The email of the user.
     * @param password - The password to check.
     * @returns The summary of the user, active or not, or null if the email is unknown or the password is wrong.
     * @throws Exception (400) if the email is not valid.
     */
    public async verifyCredentials(email: string, password: string): Promise<UserSummary | null> {
        const user = await this._repository.getByEmail(EmailValueObject.create(email));
        if (!user || !(await this._cryptoRepository.compare(password, user.password.toString()))) {
            return null;
        }
        return this.summaryOf(user);
    }

    private summaryOf(user: User): UserSummary {
        return {
            id: user.id.toString(),
            email: user.email.toString(),
            active: user.status.isActive(),
            role: user.role.toString(),
            clientId: user.clientId?.toString() ?? null,
        };
    }
}
