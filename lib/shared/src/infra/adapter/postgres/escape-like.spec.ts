import { escapeLike } from './escape-like';

describe('escapeLike', () => {
    it('escapes the LIKE wildcards and the escape character', () => {
        expect(escapeLike('50%_off\\now')).toBe('50\\%\\_off\\\\now');
    });

    it('leaves other text as it is', () => {
        expect(escapeLike('María Gómez')).toBe('María Gómez');
    });
});
