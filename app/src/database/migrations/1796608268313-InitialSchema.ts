import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * InitialSchema creates the database schema and inserts the reference data the application depends on:
 * - Module HOME (enabled).
 * - Role ADMIN: every module (`all_modules`), including the ones added in the future.
 * - Roles OWNER and CLIENT: only HOME.
 * Later changes to the schema or to this data must be done in new migrations.
 */
export class InitialSchema1796608268313 implements MigrationInterface {
    name = 'InitialSchema1796608268313';

    public async up(queryRunner: QueryRunner): Promise<void> {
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
            CREATE TABLE "roles" (
                "id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "all_modules" boolean NOT NULL DEFAULT false,
                CONSTRAINT "UQ_648e3f5447f725579d7d4ffdfb7" UNIQUE ("name"),
                CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "role_modules" (
                "role_id" character varying NOT NULL,
                "module_name" character varying NOT NULL,
                CONSTRAINT "PK_18aa38ced341a566485a15f2aa3" PRIMARY KEY ("role_id", "module_name"),
                CONSTRAINT "FK_d94c957204d1c78e702a97cc1a9" FOREIGN KEY ("role_id") REFERENCES "roles"("id")
                    ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);

        await queryRunner.query(`
            INSERT INTO "system_modules" ("id", "name", "icon", "enabled")
            VALUES (gen_random_uuid()::varchar, 'HOME', 'home', true)
            ON CONFLICT ("name") DO NOTHING
        `);
        await queryRunner.query(`
            INSERT INTO "roles" ("id", "name", "all_modules")
            VALUES
                (gen_random_uuid()::varchar, 'ADMIN', true),
                (gen_random_uuid()::varchar, 'OWNER', false),
                (gen_random_uuid()::varchar, 'CLIENT', false)
            ON CONFLICT ("name") DO NOTHING
        `);
        await queryRunner.query(`
            INSERT INTO "role_modules" ("role_id", "module_name")
            SELECT "id", 'HOME' FROM "roles" WHERE "name" IN ('OWNER', 'CLIENT')
            ON CONFLICT DO NOTHING
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP TABLE "role_modules"');
        await queryRunner.query('DROP TABLE "roles"');
        await queryRunner.query('DROP TABLE "users"');
        await queryRunner.query('DROP TABLE "system_modules"');
    }
}
