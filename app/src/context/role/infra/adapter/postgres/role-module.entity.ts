import { Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { RoleRecord } from './role.entity';

/**
 * RoleModuleRecord represents a module granted to a role, persisted in PostgreSQL.
 * The module is referenced by its name, the stable key owned by the system-module context.
 */
@Entity({ name: 'role_modules' })
export class RoleModuleRecord {
    @PrimaryColumn({ name: 'role_id', type: 'varchar' })
    roleId!: string;

    @PrimaryColumn({ name: 'module_name', type: 'varchar' })
    moduleName!: string;

    @ManyToOne(() => RoleRecord, (role) => role.modules, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'role_id' })
    role!: Relation<RoleRecord>;
}
