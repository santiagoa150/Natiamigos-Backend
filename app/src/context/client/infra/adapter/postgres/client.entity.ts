import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * ClientRecord represents the shape of a client row persisted in PostgreSQL.
 */
@Entity({ name: 'clients' })
export class ClientRecord {
    @PrimaryColumn({ type: 'varchar' })
    id!: string;

    @Column({ type: 'varchar' })
    name!: string;

    @Column({ type: 'varchar', nullable: true })
    phone!: string | null;
}
