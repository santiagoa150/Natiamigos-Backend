import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { RoleRecord } from './role.entity';

/**
 * RoleModuleRecord represents a module listed by a role, persisted in PostgreSQL: the role grants it and shows it
 * at `position` (ascending). The module is referenced by its name, the stable key owned by the system-module context.
 */
@Entity({ name: 'role_modules' })
export class RoleModuleRecord {
    @PrimaryColumn({ name: 'role_id', type: 'varchar' })
    roleId!: string;

    @PrimaryColumn({ name: 'module_name', type: 'varchar' })
    moduleName!: string;

    @Column({ type: 'integer' })
    position!: number;

    @ManyToOne(() => RoleRecord, (role) => role.modules, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'role_id' })
    role!: Relation<RoleRecord>;
}
