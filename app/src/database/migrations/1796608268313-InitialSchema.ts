import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * InitialSchema creates the database schema and inserts the reference data the application depends on:
 * - Modules HOME, NATILLERA and CLIENTS (enabled).
 * - Role ADMIN: every module (`all_modules`), including the ones added in the future; in order NATILLERA (by default),
 *   CLIENTS and HOME.
 * - Role OWNER: NATILLERA (by default) and CLIENTS.
 * - Role CLIENT: only HOME, by default.
 * A role lists its modules in `role_modules`, in display order (`position`), and names the module its users land on
 * (`default_module`). Later changes to the schema or to this data must be done in new migrations.
 */
export class InitialSchema1796608268313 implements MigrationInterface {
    name = 'InitialSchema1796608268313';

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Lets the clients be searched by name ignoring accents ("jose" finds "José").
        await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "unaccent"');
        await queryRunner.query(`
            CREATE TABLE "system_modules" (
                "id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "icon" character varying NOT NULL,
                "enabled" boolean NOT NULL DEFAULT true,
                CONSTRAINT "UQ_7efe9f0198a23342871af637de1" UNIQUE ("name"),
                CONSTRAINT "PK_03181cfef75a5c51913b27419d0" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "roles" (
                "id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "all_modules" boolean NOT NULL DEFAULT false,
                "default_module" character varying,
                CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7" UNIQUE ("name"),
                CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "role_modules" (
                "role_id" character varying NOT NULL,
                "module_name" character varying NOT NULL,
                "position" integer NOT NULL,
                CONSTRAINT "PK_18aa38ced341a566485a15f2aa3" PRIMARY KEY ("role_id", "module_name"),
                CONSTRAINT "FK_d94c957204d1c78e702a97cc1a9" FOREIGN KEY ("role_id") REFERENCES "roles"("id")
                    ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "users" (
                "id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "email" character varying NOT NULL,
                "password" character varying NOT NULL,
                "status" character varying NOT NULL,
                "role" character varying NOT NULL,
                CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "natilleras" (
                "id" character varying NOT NULL,
                "year" integer NOT NULL,
                "status" character varying NOT NULL,
                "management_fee" integer NOT NULL,
                "minimum_monthly_contribution" integer NOT NULL,
                "penalty_free_days" integer NOT NULL,
                "late_penalty_per_week" integer NOT NULL,
                "loan_interest_percentage" numeric(5, 2) NOT NULL,
                "client_limit" integer NOT NULL,
                CONSTRAINT "UQ_66ce4396b428520860f166207ec" UNIQUE ("year"),
                CONSTRAINT "PK_1848c361f363bd7b5cc28b3183e" PRIMARY KEY ("id")
            )
        `);
        // Only one natillera can be active at a time.
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_natilleras_single_active" ON "natilleras" ("status")
            WHERE "status" = 'ACTIVE'
        `);
        await queryRunner.query(`
            CREATE TABLE "clients" (
                "id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "phone" character varying,
                CONSTRAINT "PK_f1ab7cf3a5714dbc6bb4e1c28a4" PRIMARY KEY ("id")
            )
        `);
        // The clients that take part in each natillera. The client is referenced by its identifier, owned by the
        // client context, so it has no foreign key.
        await queryRunner.query(`
            CREATE TABLE "natillera_clients" (
                "natillera_id" character varying NOT NULL,
                "client_id" character varying NOT NULL,
                CONSTRAINT "PK_bc2e9d3eebca3ddd3fbdcde364c" PRIMARY KEY ("natillera_id", "client_id"),
                CONSTRAINT "FK_ac4634c164db231cd03e4d6c301" FOREIGN KEY ("natillera_id") REFERENCES "natilleras"("id")
                    ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_natillera_clients_client_id" ON "natillera_clients" ("client_id")
        `);

        await queryRunner.query(`
            INSERT INTO "system_modules" ("id", "name", "icon", "enabled")
            VALUES
                (gen_random_uuid()::varchar, 'HOME', 'home', true),
                (gen_random_uuid()::varchar, 'NATILLERA', 'piggy-bank', true),
                (gen_random_uuid()::varchar, 'CLIENTS', 'users', true)
            ON CONFLICT ("name") DO NOTHING
        `);
        await queryRunner.query(`
            INSERT INTO "roles" ("id", "name", "all_modules", "default_module")
            VALUES
                (gen_random_uuid()::varchar, 'ADMIN', true, 'NATILLERA'),
                (gen_random_uuid()::varchar, 'OWNER', false, 'NATILLERA'),
                (gen_random_uuid()::varchar, 'CLIENT', false, 'HOME')
            ON CONFLICT ("name") DO NOTHING
        `);
        await queryRunner.query(`
            INSERT INTO "role_modules" ("role_id", "module_name", "position")
            SELECT "roles"."id", "grants"."module_name", "grants"."position"
            FROM (
                VALUES
                    ('ADMIN', 'NATILLERA', 1),
                    ('ADMIN', 'CLIENTS', 2),
                    ('ADMIN', 'HOME', 3),
                    ('OWNER', 'NATILLERA', 1),
                    ('OWNER', 'CLIENTS', 2),
                    ('CLIENT', 'HOME', 1)
            ) AS "grants" ("role_name", "module_name", "position")
            JOIN "roles" ON "roles"."name" = "grants"."role_name"
            ON CONFLICT DO NOTHING
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP INDEX "IDX_natillera_clients_client_id"');
        await queryRunner.query('DROP TABLE "natillera_clients"');
        await queryRunner.query('DROP TABLE "clients"');
        await queryRunner.query('DROP INDEX "IDX_natilleras_single_active"');
        await queryRunner.query('DROP TABLE "natilleras"');
        await queryRunner.query('DROP TABLE "users"');
        await queryRunner.query('DROP TABLE "role_modules"');
        await queryRunner.query('DROP TABLE "roles"');
        await queryRunner.query('DROP TABLE "system_modules"');
        // The unaccent extension is kept: other database objects may use it.
    }
}
