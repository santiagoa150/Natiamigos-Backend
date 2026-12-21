import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * AuthSessionRecord represents a session persisted in PostgreSQL. It keeps only the hashes of the refresh tokens. The
 * user is referenced by its identifier, owned by the user context, so it has no foreign key.
 */
@Entity({ name: 'auth_sessions' })
export class AuthSessionRecord {
    @PrimaryColumn({ type: 'varchar', primaryKeyConstraintName: 'PK_auth_sessions' })
    id!: string;

    @Column({ name: 'user_id', type: 'varchar' })
    userId!: string;

    @Index('UQ_auth_sessions_token_hash', { unique: true })
    @Column({ name: 'token_hash', type: 'varchar' })
    tokenHash!: string;

    @Index('UQ_auth_sessions_previous_token_hash', { unique: true })
    @Column({ name: 'previous_token_hash', type: 'varchar', nullable: true })
    previousTokenHash!: string | null;

    @Column({ name: 'rotated_at', type: 'timestamptz', nullable: true })
    rotatedAt!: Date | null;

    @Column({ type: 'boolean' })
    persistent!: boolean;

    @Column({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date;

    @Column({ name: 'expires_at', type: 'timestamptz' })
    expiresAt!: Date;

    @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
    revokedAt!: Date | null;
}
