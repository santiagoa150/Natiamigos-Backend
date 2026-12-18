import { configWith } from '@test/support/unit';
import { Argon2Repository } from './argon2.repository';

describe('Argon2Repository', () => {
    const repository = new Argon2Repository(configWith({ CRYPTO_PEPPER: 'pepper-0123456789-0123456789-0123456789' }));

    it('hashes with Argon2id and verifies the original value only', async () => {
        const hash = await repository.hash('Secret-123');

        expect(hash).toMatch(/^\$argon2id\$/);
        await expect(repository.compare('Secret-123', hash)).resolves.toBe(true);
        await expect(repository.compare('secret-123', hash)).resolves.toBe(false);
    });

    it('adds the pepper, so a hash made with another pepper does not verify', async () => {
        const otherPepper = new Argon2Repository(configWith({ CRYPTO_PEPPER: 'another-pepper-0123456789-0123456789' }));
        const hash = await otherPepper.hash('Secret-123');

        await expect(repository.compare('Secret-123', hash)).resolves.toBe(false);
    });
});
