import { Column, Entity, OneToMany, PrimaryColumn } from 'typeorm';
import { RoleModuleRecord } from './role-module.entity';

/**
 * RoleRecord represents the shape of a role row persisted in PostgreSQL.
 */
@Entity({ name: 'roles' })
export class RoleRecord {
    @PrimaryColumn({ type: 'varchar' })
    id!: string;

    @Column({ type: 'varchar', unique: true })
    name!: string;

    @Column({ name: 'all_modules', type: 'boolean', default: false })
    allModules!: boolean;

    @Column({ name: 'default_module', type: 'varchar', nullable: true })
    defaultModule!: string | null;

    @OneToMany(() => RoleModuleRecord, (roleModule) => roleModule.role)
    modules!: RoleModuleRecord[];
}
