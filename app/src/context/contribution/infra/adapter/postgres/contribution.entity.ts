import { Column, Entity, PrimaryColumn } from 'typeorm';

const PRIMARY_KEY = 'PK_contributions';

/**
 * ContributionRecord represents the contribution of a client to a natillera for a month, persisted in PostgreSQL. The
 * natillera, the client and the users that recorded it are referenced by their identifiers, owned by other contexts, so
 * they have no foreign key.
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

    @Column({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date;

    @Column({ name: 'created_by', type: 'varchar' })
    createdBy!: string;

    @Column({ name: 'updated_at', type: 'timestamptz' })
    updatedAt!: Date;

    @Column({ name: 'updated_by', type: 'varchar' })
    updatedBy!: string;
}

/**
 * ContributionRow is a row of the contributions table as PostgreSQL returns it, with the column names.
 */
export interface ContributionRow {
    natillera_id: string;
    client_id: string;
    month: number;
    amount: number;
    created_at: Date;
    created_by: string;
    updated_at: Date;
    updated_by: string;
}
