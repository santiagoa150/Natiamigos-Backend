import { Column, Entity, PrimaryColumn, Unique } from 'typeorm';

/**
 * UserRecord represents the shape of a user row persisted in PostgreSQL.
 */
@Entity({ name: 'users' })
@Unique('UQ_users_client_id', ['clientId'])
export class UserRecord {
    @PrimaryColumn({ type: 'varchar' })
    id!: string;

    @Column({ type: 'varchar' })
    name!: string;

    @Column({ type: 'varchar', unique: true })
    email!: string;

    @Column({ type: 'varchar' })
    password!: string;

    @Column({ type: 'varchar' })
    status!: string;

    @Column({ type: 'varchar' })
    role!: string;

    /** The client the user is, owned by the client context: referenced by its identifier, without a foreign key. */
    @Column({ name: 'client_id', type: 'varchar', nullable: true })
    clientId!: string | null;
}
