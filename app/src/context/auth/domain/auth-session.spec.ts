import { anAuthSession, SESSION_LIFETIME, SESSION_STARTED_AT } from '@test/support/builders';
import { AuthSession, ROTATION_GRACE_PERIOD } from './auth-session';

/** A moment a given number of milliseconds after the session started. */
const after = (ms: number) => new Date(SESSION_STARTED_AT.getTime() + ms);

describe('AuthSession', () => {
    it('starts at the login and lasts a fixed time, with its first refresh token', () => {
        const session = AuthSession.start('user-1', 'hash-1', true, SESSION_LIFETIME, SESSION_STARTED_AT);

        expect(session.id.toString()).toMatch(/^[0-9a-f-]{36}$/);
        expect(session.userId.toString()).toBe('user-1');
        expect(session.tokenHash.toString()).toBe('hash-1');
        expect(session.previousTokenHash).toBeNull();
        expect(session.rotatedAt).toBeNull();
        expect(session.persistent.toBoolean()).toBe(true);
        expect(session.createdAt.toDate()).toBe(SESSION_STARTED_AT);
        expect(session.expiresAt.toDate()).toEqual(after(SESSION_LIFETIME));
        expect(session.revokedAt).toBeNull();
    });

    it('starts now by default', () => {
        const before = Date.now();

        const session = AuthSession.start('user-1', 'hash-1', false, 1000);

        expect(session.createdAt.toDate().getTime()).toBeGreaterThanOrEqual(before);
        expect(session.isAlive()).toBe(true);
        session.rotate('hash-2');
        expect(session.useOf('hash-1')).toBe('GRACE');
    });

    it('is alive until it expires, however much it is used', () => {
        const session = anAuthSession();

        expect(session.isAlive(after(SESSION_LIFETIME - 1))).toBe(true);
        expect(session.isAlive(after(SESSION_LIFETIME))).toBe(false);
        expect(session.useOf('hash-1', after(SESSION_LIFETIME))).toBe('REJECTED');
    });

    it('accepts its current refresh token, and rejects any other', () => {
        const session = anAuthSession();

        expect(session.useOf('hash-1', after(1))).toBe('CURRENT');
        expect(session.useOf('hash-x', after(1))).toBe('REJECTED');
    });

    it('replaces its refresh token, accepting the replaced one only for the grace period', () => {
        const session = anAuthSession();
        session.rotate('hash-2', after(1000));

        expect(session.tokenHash.toString()).toBe('hash-2');
        expect(session.previousTokenHash?.toString()).toBe('hash-1');
        expect(session.rotatedAt?.toDate()).toEqual(after(1000));
        expect(session.useOf('hash-2', after(2000))).toBe('CURRENT');
        expect(session.useOf('hash-1', after(1000 + ROTATION_GRACE_PERIOD))).toBe('GRACE');
        expect(session.useOf('hash-1', after(1001 + ROTATION_GRACE_PERIOD))).toBe('REUSED');
    });

    it('treats a replaced token as reused when it does not know when it was replaced', () => {
        const session = AuthSession.create(
            'session-1',
            'user-1',
            'hash-2',
            'hash-1',
            null,
            false,
            SESSION_STARTED_AT,
            after(SESSION_LIFETIME),
            null,
        );

        expect(session.useOf('hash-1', after(1))).toBe('REUSED');
    });

    it('ends once when revoked, keeping when it ended', () => {
        const session = anAuthSession();
        session.revoke(after(1000));
        session.revoke(after(2000));

        expect(session.revokedAt?.toDate()).toEqual(after(1000));
        expect(session.isAlive(after(1001))).toBe(false);
        expect(session.useOf('hash-1', after(1001))).toBe('REJECTED');
    });

    it('is revoked now by default', () => {
        const session = anAuthSession();
        session.revoke();

        expect(session.isAlive()).toBe(false);
    });
});
