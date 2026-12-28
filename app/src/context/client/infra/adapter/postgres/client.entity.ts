import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';

/**
 * ClientRecord represents the shape of a client row persisted in PostgreSQL. A client may depend on another one, its
 * holder, which must exist and cannot be the client itself.
 */
@Entity({ name: 'clients' })
@Index('IDX_clients_holder_id', ['holderId'])
@Check('CHK_clients_holder_not_self', '"holder_id" <> "id"')
export class ClientRecord {
    @PrimaryColumn({ type: 'varchar' })
    id!: string;

    @Column({ type: 'varchar' })
    name!: string;

    @Column({ type: 'varchar', nullable: true })
    phone!: string | null;

    /** The client it depends on, or null when it depends on no one. */
    @Column({ name: 'holder_id', type: 'varchar', nullable: true })
    holderId!: string | null;

    @ManyToOne(() => ClientRecord)
    @JoinColumn({ name: 'holder_id', foreignKeyConstraintName: 'FK_clients_holder' })
    holder?: Relation<ClientRecord>;
}
