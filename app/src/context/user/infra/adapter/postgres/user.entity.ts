import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * UserRecord represents the shape of a user row persisted in PostgreSQL.
 */
@Entity({ name: 'users' })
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
}
