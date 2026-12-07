import { Column, Entity, PrimaryColumn } from 'typeorm';

const PRIMARY_KEY = 'PK_contributions';

/**
 * ContributionRecord represents the contribution of a client to a natillera for a month, persisted in PostgreSQL. The
 * natillera and the client are referenced by their identifiers, owned by other contexts, so they have no foreign key.
 */
@Entity({ name: 'contributions' })
export class ContributionRecord {
    @PrimaryColumn({ name: 'natillera_id', type: 'varchar', primaryKeyConstraintName: PRIMARY_KEY })
    natilleraId!: string;

    @PrimaryColumn({ name: 'client_id', type: 'varchar', primaryKeyConstraintName: PRIMARY_KEY })
    clientId!: string;

    @PrimaryColumn({ type: 'integer', primaryKeyConstraintName: PRIMARY_KEY })
    month!: number;

    @Column({ type: 'integer' })
    amount!: number;
}
