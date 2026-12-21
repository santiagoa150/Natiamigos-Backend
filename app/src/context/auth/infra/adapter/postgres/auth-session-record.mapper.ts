import { AuthSession } from '../../../domain/auth-session';
import { AuthSessionRecord } from './auth-session.entity';

/**
 * AuthSessionRecordMapper converts between the AuthSession domain entity and its persistence representation.
 */
export class AuthSessionRecordMapper {
    /**
     * Creates an AuthSession domain entity from an AuthSessionRecord.
     * @param record - The AuthSessionRecord to convert.
     * @returns The resulting AuthSession domain entity.
     */
    public create(record: AuthSessionRecord): AuthSession {
        return AuthSession.create(
            record.id,
            record.userId,
            record.tokenHash,
            record.previousTokenHash,
            record.rotatedAt,
            record.persistent,
            record.createdAt,
            record.expiresAt,
            record.revokedAt,
        );
    }

    /**
     * Normalizes an AuthSession domain entity into its AuthSessionRecord representation.
     * @param domain - The AuthSession domain entity to convert.
     * @returns The resulting AuthSessionRecord.
     */
    public normalize(domain: AuthSession): AuthSessionRecord {
        const record = new AuthSessionRecord();
        record.id = domain.id.toString();
        record.userId = domain.userId.toString();
        record.tokenHash = domain.tokenHash.toString();
        record.previousTokenHash = domain.previousTokenHash?.toString() ?? null;
        record.rotatedAt = domain.rotatedAt?.toDate() ?? null;
        record.persistent = domain.persistent.toBoolean();
        record.createdAt = domain.createdAt.toDate();
        record.expiresAt = domain.expiresAt.toDate();
        record.revokedAt = domain.revokedAt?.toDate() ?? null;
        return record;
    }
}
