import {
    ArrayValueObject,
    BooleanValueObject,
    DateValueObject,
    IdValueObject,
    NumberValueObject,
    StringValueObject,
} from '.';

describe('shared value objects', () => {
    it('keep their value', () => {
        const date = new Date('2026-01-02T03:04:05.000Z');

        expect(StringValueObject.create('text').toString()).toBe('text');
        expect(NumberValueObject.create(7).toNumber()).toBe(7);
        expect(BooleanValueObject.create(true).toBoolean()).toBe(true);
        expect(ArrayValueObject.create(['a', 'b']).toArray()).toEqual(['a', 'b']);
        expect(DateValueObject.create(date).toDate()).toBe(date);
        expect(DateValueObject.create(date).toIsoString()).toBe('2026-01-02T03:04:05.000Z');
    });

    it('generate a different UUID for each identifier', () => {
        const first = IdValueObject.generate().toString();
        const second = IdValueObject.generate().toString();

        expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
        expect(first).not.toBe(second);
    });
});
