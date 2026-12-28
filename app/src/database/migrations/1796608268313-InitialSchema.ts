import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * InitialSchema creates the database schema and inserts the reference data the application depends on:
 * - Modules NATILLERA, CLIENTS, CONSOLIDATED, RAFFLES and SAVINGS (enabled): RAFFLES shows the raffles (sorteos) of
 *   the natillera, and SAVINGS shows the user what the client it is linked to saved (its contributions).
 * - Role ADMIN: every module (`all_modules`), including the ones added in the future; in order NATILLERA (by default),
 *   CLIENTS, CONSOLIDATED, RAFFLES and SAVINGS.
 * - Role OWNER: NATILLERA (by default), CLIENTS, CONSOLIDATED, RAFFLES and SAVINGS.
 * - Role CLIENT: only SAVINGS, by default.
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
        // A user can be linked to the client it is (one user per client). The client is owned by the client context, so
        // it has no foreign key.
        await queryRunner.query(`
            CREATE TABLE "users" (
                "id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "email" character varying NOT NULL,
                "password" character varying NOT NULL,
                "status" character varying NOT NULL,
                "role" character varying NOT NULL,
                "client_id" character varying,
                CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
                CONSTRAINT "UQ_users_client_id" UNIQUE ("client_id"),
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
                "ticket_books_per_raffle" integer NOT NULL,
                "ticket_price" integer NOT NULL,
                CONSTRAINT "UQ_66ce4396b428520860f166207ec" UNIQUE ("year"),
                CONSTRAINT "PK_1848c361f363bd7b5cc28b3183e" PRIMARY KEY ("id")
            )
        `);
        // Only one natillera can be active at a time.
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_natilleras_single_active" ON "natilleras" ("status")
            WHERE "status" = 'ACTIVE'
        `);
        // A client may depend on another one, its holder (e.g. a mother who keeps her son's natillera).
        await queryRunner.query(`
            CREATE TABLE "clients" (
                "id" character varying NOT NULL,
                "name" character varying NOT NULL,
                "phone" character varying,
                "holder_id" character varying,
                CONSTRAINT "CHK_clients_holder_not_self" CHECK ("holder_id" <> "id"),
                CONSTRAINT "PK_f1ab7cf3a5714dbc6bb4e1c28a4" PRIMARY KEY ("id"),
                CONSTRAINT "FK_clients_holder" FOREIGN KEY ("holder_id") REFERENCES "clients"("id")
                    ON DELETE NO ACTION ON UPDATE NO ACTION
            )
        `);
        await queryRunner.query('CREATE INDEX "IDX_clients_holder_id" ON "clients" ("holder_id")');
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
        // The contributions (abonos) each client pays into a natillera, one per month, with when they were first recorded
        // and last changed, and by which users. The natillera, the client and the users are referenced by their
        // identifiers, owned by other contexts, so they have no foreign key.
        await queryRunner.query(`
            CREATE TABLE "contributions" (
                "natillera_id" character varying NOT NULL,
                "client_id" character varying NOT NULL,
                "month" integer NOT NULL,
                "amount" integer NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "created_by" character varying NOT NULL,
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "updated_by" character varying NOT NULL,
                CONSTRAINT "PK_contributions" PRIMARY KEY ("natillera_id", "client_id", "month")
            )
        `);

        // The raffles (sorteos) each natillera runs, with how their tickets are split among the clients and who started
        // them, closed their selection of numbers and finished them, and when. The natillera and the users are
        // referenced by their identifiers, owned by other contexts, so they have no foreign key.
        await queryRunner.query(`
            CREATE TABLE "raffles" (
                "id" character varying NOT NULL,
                "natillera_id" character varying NOT NULL,
                "start_date" date NOT NULL,
                "draw_date" date NOT NULL,
                "status" character varying NOT NULL,
                "ticket_books" integer NOT NULL,
                "ticket_price" integer NOT NULL,
                "tickets_per_client" integer NOT NULL,
                "homogeneous" boolean NOT NULL,
                "profit" integer,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "created_by" character varying NOT NULL,
                "selection_closed_at" TIMESTAMP WITH TIME ZONE,
                "selection_closed_by" character varying,
                "finished_at" TIMESTAMP WITH TIME ZONE,
                "finished_by" character varying,
                CONSTRAINT "PK_raffles" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_raffles_natillera_id" ON "raffles" ("natillera_id")
        `);
        // Only one raffle can be open at a time: selecting numbers or in progress.
        await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_raffles_single_open" ON "raffles" ("status")
            WHERE "status" IN ('SELECTING_NUMBERS', 'IN_PROGRESS')
        `);
        // The clients that take part in each raffle, taken from its natillera when it starts, and the tickets each one
        // sells. The client is owned by the client context, so it has no foreign key.
        await queryRunner.query(`
            CREATE TABLE "raffle_participants" (
                "raffle_id" character varying NOT NULL,
                "client_id" character varying NOT NULL,
                "tickets" integer NOT NULL,
                CONSTRAINT "PK_raffle_participants" PRIMARY KEY ("raffle_id", "client_id"),
                CONSTRAINT "FK_raffle_participants_raffle_id" FOREIGN KEY ("raffle_id") REFERENCES "raffles"("id")
                    ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);

        // The tickets of each raffle whose number is assigned to one of its clients: a ticket book, from 1, and a
        // number of that book, from 0 to 99, so each ticket is assigned once. They go away with their participant.
        await queryRunner.query(`
            CREATE TABLE "raffle_tickets" (
                "raffle_id" character varying NOT NULL,
                "book" integer NOT NULL,
                "number" integer NOT NULL,
                "client_id" character varying NOT NULL,
                CONSTRAINT "CHK_raffle_tickets_number" CHECK ("number" BETWEEN 0 AND 99),
                CONSTRAINT "CHK_raffle_tickets_book" CHECK ("book" >= 1),
                CONSTRAINT "PK_raffle_tickets" PRIMARY KEY ("raffle_id", "book", "number"),
                CONSTRAINT "FK_raffle_tickets_participant" FOREIGN KEY ("raffle_id", "client_id")
                    REFERENCES "raffle_participants"("raffle_id", "client_id") ON DELETE CASCADE ON UPDATE NO ACTION
            )
        `);
        await queryRunner.query(
            'CREATE INDEX "IDX_raffle_tickets_participant" ON "raffle_tickets" ("raffle_id", "client_id")',
        );

        // The sessions of the users, from the login until they expire or are revoked. Only the hashes of the refresh
        // tokens are kept: the current one and the one it replaced last. The user is owned by the user context, so it
        // has no foreign key.
        await queryRunner.query(`
            CREATE TABLE "auth_sessions" (
                "id" character varying NOT NULL,
                "user_id" character varying NOT NULL,
                "token_hash" character varying NOT NULL,
                "previous_token_hash" character varying,
                "rotated_at" TIMESTAMP WITH TIME ZONE,
                "persistent" boolean NOT NULL,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "revoked_at" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "PK_auth_sessions" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_auth_sessions_token_hash" ON "auth_sessions" ("token_hash")
        `);
        await queryRunner.query(`
            CREATE UNIQUE INDEX "UQ_auth_sessions_previous_token_hash" ON "auth_sessions" ("previous_token_hash")
        `);

        await queryRunner.query(`
            INSERT INTO "system_modules" ("id", "name", "icon", "enabled")
            VALUES
                (gen_random_uuid()::varchar, 'NATILLERA', 'piggy-bank', true),
                (gen_random_uuid()::varchar, 'CLIENTS', 'users', true),
                (gen_random_uuid()::varchar, 'CONSOLIDATED', 'sheet', true),
                (gen_random_uuid()::varchar, 'RAFFLES', 'ticket', true),
                (gen_random_uuid()::varchar, 'SAVINGS', 'wallet', true)
            ON CONFLICT ("name") DO NOTHING
        `);
        await queryRunner.query(`
            INSERT INTO "roles" ("id", "name", "all_modules", "default_module")
            VALUES
                (gen_random_uuid()::varchar, 'ADMIN', true, 'NATILLERA'),
                (gen_random_uuid()::varchar, 'OWNER', false, 'NATILLERA'),
                (gen_random_uuid()::varchar, 'CLIENT', false, 'SAVINGS')
            ON CONFLICT ("name") DO NOTHING
        `);
        await queryRunner.query(`
            INSERT INTO "role_modules" ("role_id", "module_name", "position")
            SELECT "roles"."id", "grants"."module_name", "grants"."position"
            FROM (
                VALUES
                    ('ADMIN', 'NATILLERA', 1),
                    ('ADMIN', 'CLIENTS', 2),
                    ('ADMIN', 'CONSOLIDATED', 3),
                    ('ADMIN', 'RAFFLES', 4),
                    ('ADMIN', 'SAVINGS', 5),
                    ('OWNER', 'NATILLERA', 1),
                    ('OWNER', 'CLIENTS', 2),
                    ('OWNER', 'CONSOLIDATED', 3),
                    ('OWNER', 'RAFFLES', 4),
                    ('OWNER', 'SAVINGS', 5),
                    ('CLIENT', 'SAVINGS', 1)
            ) AS "grants" ("role_name", "module_name", "position")
            JOIN "roles" ON "roles"."name" = "grants"."role_name"
            ON CONFLICT DO NOTHING
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP INDEX "UQ_auth_sessions_previous_token_hash"');
        await queryRunner.query('DROP INDEX "UQ_auth_sessions_token_hash"');
        await queryRunner.query('DROP TABLE "auth_sessions"');
        await queryRunner.query('DROP INDEX "IDX_raffle_tickets_participant"');
        await queryRunner.query('DROP TABLE "raffle_tickets"');
        await queryRunner.query('DROP TABLE "raffle_participants"');
        await queryRunner.query('DROP INDEX "IDX_raffles_single_open"');
        await queryRunner.query('DROP INDEX "IDX_raffles_natillera_id"');
        await queryRunner.query('DROP TABLE "raffles"');
        await queryRunner.query('DROP TABLE "contributions"');
        await queryRunner.query('DROP INDEX "IDX_natillera_clients_client_id"');
        await queryRunner.query('DROP TABLE "natillera_clients"');
        await queryRunner.query('DROP INDEX "IDX_clients_holder_id"');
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
