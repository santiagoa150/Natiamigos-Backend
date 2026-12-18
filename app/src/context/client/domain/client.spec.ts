import { HttpStatus } from '@nestjs/common';
import { syncExceptionOf } from '@test/support/unit';
import { Client } from './client';
import { ClientNameValueObject } from './value-object/client-name.value-object';
import { PhoneValueObject } from './value-object/phone.value-object';

describe('Client', () => {
    it('registers a client with a new id, a tidy name and its phone', () => {
        const client = Client.register('  Ana   María  ', '300 123-4567');

        expect(client.id.toString()).toEqual(expect.any(String));
        expect(client.name.toString()).toBe('Ana María');
        expect(client.phone?.toString()).toBe('3001234567');
    });

    it.each([undefined, null, '', '   '])('registers a client without phone when it is %p', (phone) => {
        expect(Client.register('Ana', phone).phone).toBeNull();
    });

    it('rehydrates a stored client, with or without phone', () => {
        expect(Client.create('client-1', 'Ana', null).phone).toBeNull();
        expect(Client.create('client-1', 'Ana', '+573001234567').phone?.toString()).toBe('+573001234567');
    });

    it('updates the name and the phone', () => {
        const client = Client.create('client-1', 'Ana', '3001234567');

        client.update('Ana Pérez', null);

        expect(client.name.toString()).toBe('Ana Pérez');
        expect(client.phone).toBeNull();
    });

    it('keeps its data when the update is not valid', () => {
        const client = Client.create('client-1', 'Ana', '3001234567');

        expect(() => client.update('Ana Pérez', 'abc')).toThrow();
        expect(client.name.toString()).toBe('Ana');
    });

    it.each(['A', ' A ', 'x'.repeat(101), 42])('rejects the name %p', (name) => {
        const error = syncExceptionOf(() => ClientNameValueObject.create(name as string));

        expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        expect(error.message).toContain('between 2 and 100');
    });

    it.each([
        ['(300) 123.45-67', '3001234567'],
        ['+57 300 123 4567', '+573001234567'],
        ['1234567', '1234567'],
    ])('reads the phone %p as %p', (phone, expected) => {
        expect(PhoneValueObject.create(phone).toString()).toBe(expected);
    });

    it.each(['123456', '1234567890123456', '300-abc-4567', '++573001234567', 3001234567])(
        'rejects the phone %p',
        (phone) => {
            expect(syncExceptionOf(() => PhoneValueObject.create(phone as string)).message).toContain(
                '7 and 15 digits',
            );
        },
    );
});
