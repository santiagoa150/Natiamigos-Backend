import { NumericTransformer } from './numeric.transformer';

describe('NumericTransformer', () => {
    it('writes numbers as they are', () => {
        expect(NumericTransformer.to(2.5)).toBe(2.5);
        expect(NumericTransformer.to(null)).toBeNull();
    });

    it('reads PostgreSQL numerics, which arrive as text, as numbers', () => {
        expect(NumericTransformer.from('2.50')).toBe(2.5);
        expect(NumericTransformer.from(null)).toBeNull();
    });
});
