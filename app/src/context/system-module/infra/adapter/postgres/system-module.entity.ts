import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * SystemModuleRecord represents the shape of a system module row persisted in PostgreSQL.
 */
@Entity({ name: 'system_modules' })
export class SystemModuleRecord {
    @PrimaryColumn({ type: 'varchar' })
    id!: string;

    @Column({ type: 'varchar', unique: true })
    name!: string;

    @Column({ type: 'varchar' })
    icon!: string;

    @Column({ type: 'boolean', default: true })
    enabled!: boolean;
}
