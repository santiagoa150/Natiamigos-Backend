import { Column, Entity, Index, OneToMany, PrimaryColumn, VirtualColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { RaffleParticipantRecord } from './raffle-participant.entity';

/**
 * RaffleRecord represents a raffle persisted in PostgreSQL, with its participants in {@link RaffleParticipantRecord} and
 * the tickets whose number is assigned in RaffleTicketRecord, which it counts when it is loaded.
 * The natillera and the users that started it, closed its selection and finished it are referenced by their
 * identifiers, owned by other contexts, so they have no foreign key. A unique partial index keeps a single open raffle:
 * one that selects numbers or is in progress.
 */
@Entity({ name: 'raffles' })
@Index('IDX_raffles_natillera_id', ['natilleraId'])
@Index('IDX_raffles_single_open', ['status'], {
    unique: true,
    where: "\"status\" IN ('SELECTING_NUMBERS', 'IN_PROGRESS')",
})
export class RaffleRecord {
    @PrimaryColumn({ type: 'varchar', primaryKeyConstraintName: 'PK_raffles' })
    id!: string;

    @Column({ name: 'natillera_id', type: 'varchar' })
    natilleraId!: string;

    /** The day the raffle starts, as PostgreSQL returns a date: YYYY-MM-DD. */
    @Column({ name: 'start_date', type: 'date' })
    startDate!: string;

    /** The day the raffle is drawn, as YYYY-MM-DD. */
    @Column({ name: 'draw_date', type: 'date' })
    drawDate!: string;

    @Column({ type: 'varchar' })
    status!: string;

    @Column({ name: 'ticket_books', type: 'integer' })
    ticketBooks!: number;

    @Column({ name: 'ticket_price', type: 'integer' })
    ticketPrice!: number;

    /** How many tickets each client sells, except the ones with one less. */
    @Column({ name: 'tickets_per_client', type: 'integer' })
    ticketsPerClient!: number;

    /** Whether every client sells the same tickets; when not, some sell one less. */
    @Column({ type: 'boolean' })
    homogeneous!: boolean;

    @Column({ type: 'integer', nullable: true })
    profit!: number | null;

    @Column({ name: 'created_at', type: 'timestamptz' })
    createdAt!: Date;

    @Column({ name: 'created_by', type: 'varchar' })
    createdBy!: string;

    @Column({ name: 'selection_closed_at', type: 'timestamptz', nullable: true })
    selectionClosedAt!: Date | null;

    @Column({ name: 'selection_closed_by', type: 'varchar', nullable: true })
    selectionClosedBy!: string | null;

    @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
    finishedAt!: Date | null;

    @Column({ name: 'finished_by', type: 'varchar', nullable: true })
    finishedBy!: string | null;

    /** How many of its tickets have their number assigned to a client; counted on every load, never saved. */
    @VirtualColumn({
        type: 'integer',
        query: (alias) =>
            `SELECT COUNT(*)::int FROM "raffle_tickets" WHERE "raffle_tickets"."raffle_id" = ${alias}."id"`,
    })
    assignedTickets!: number;

    @OneToMany(() => RaffleParticipantRecord, (participant) => participant.raffle)
    participants?: Relation<RaffleParticipantRecord[]>;
}
