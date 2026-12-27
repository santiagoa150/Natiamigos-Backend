import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import { User } from './user';
import { EmailValueObject } from './value-object/email.value-object';
import { PasswordValueObject } from './value-object/password.value-object';
import { UserStatusValueObject } from './value-object/user-status.value-object';

describe('User', () => {
    it('registers an active user without a client', () => {
        const user = User.register('Ana', 'ana@natiamigos.test', 'hash', 'OWNER');

        expect(user.id.toString()).toEqual(expect.any(String));
        expect(user.name.toString()).toBe('Ana');
        expect(user.email.toString()).toBe('ana@natiamigos.test');
        expect(user.password.toString()).toBe('hash');
        expect(user.status.isActive()).toBe(true);
        expect(user.role.toString()).toBe('OWNER');
        expect(user.clientId).toBeNull();
    });

    it('rehydrates a stored user, with or without client', () => {
        expect(User.create('user-1', 'Ana', 'ana@natiamigos.test', 'hash', 'INACTIVE', 'CLIENT').clientId).toBeNull();
        expect(
            User.create(
                'user-1',
                'Ana',
                'ana@natiamigos.test',
                'hash',
                'ACTIVE',
                'CLIENT',
                'client-1',
            ).clientId?.toString(),
        ).toBe('client-1');
    });

    it.each(['ana@natiamigos.co', 'a.b-c@sub.domain.org'])('accepts the email %p', (email) => {
        expect(EmailValueObject.create(email).toString()).toBe(email);
    });

    it.each(['ana', 'ana@', 'ana@host', 'ana+tag@natiamigos.co', 'a na@natiamigos.co'])(
        'rejects the email %p',
        (email) => {
            expect(syncExceptionOf(() => EmailValueObject.create(email)).getStatus()).toBe(HttpStatus.BAD_REQUEST);
        },
    );

    it('links a user to a client', () => {
        const user = User.register('Ana', 'ana@natiamigos.test', 'hash', 'CLIENT');

        user.linkTo('client-1');

        expect(user.clientId?.toString()).toBe('client-1');
    });

    it('accepts a strong password', () => {
        expect(() => PasswordValueObject.validate('Str0ng-pass')).not.toThrow();
    });

    it.each(['Sh0rt-', 'nouppercase1!', 'NOLOWERCASE1!', 'NoDigits!!', 'NoSpecial123'])(
        'rejects the password %p',
        (password) => {
            expect(syncExceptionOf(() => PasswordValueObject.validate(password)).getStatus()).toBe(
                HttpStatus.BAD_REQUEST,
            );
        },
    );

    it('knows whether the status is active', () => {
        expect(UserStatusValueObject.createActive().isActive()).toBe(true);
        expect(UserStatusValueObject.createInactive().isActive()).toBe(false);
        expect(UserStatusValueObject.create('INACTIVE').isActive()).toBe(false);
    });

    it('rejects an unknown status', () => {
        expect(syncExceptionOf(() => UserStatusValueObject.create('BLOCKED')).getStatus()).toBe(HttpStatus.BAD_REQUEST);
    });
});
