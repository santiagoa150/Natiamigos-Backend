import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { RaffleParticipantRecord } from './raffle-participant.entity';

/**
 * RaffleTicketRecord represents a ticket of a raffle whose number is assigned to a client, persisted in PostgreSQL. A
 * ticket is a ticket book (1 to the books of the raffle) and a number of that book (0 to 99, shown as 00 to 99), so
 * each one is assigned once. It belongs to a participant of the raffle, and goes away with it.
 */
@Entity({ name: 'raffle_tickets' })
@Index('IDX_raffle_tickets_participant', ['raffleId', 'clientId'])
@Check('CHK_raffle_tickets_book', '"book" >= 1')
@Check('CHK_raffle_tickets_number', '"number" BETWEEN 0 AND 99')
export class RaffleTicketRecord {
    @PrimaryColumn({ name: 'raffle_id', type: 'varchar', primaryKeyConstraintName: 'PK_raffle_tickets' })
    raffleId!: string;

    /** The ticket book of the ticket, from 1. */
    @PrimaryColumn({ type: 'integer', primaryKeyConstraintName: 'PK_raffle_tickets' })
    book!: number;

    /** The number of the ticket in its book, from 0 to 99. */
    @PrimaryColumn({ type: 'integer', primaryKeyConstraintName: 'PK_raffle_tickets' })
    number!: number;

    @Column({ name: 'client_id', type: 'varchar' })
    clientId!: string;

    @ManyToOne(() => RaffleParticipantRecord, { onDelete: 'CASCADE' })
    @JoinColumn([
        {
            name: 'raffle_id',
            referencedColumnName: 'raffleId',
            foreignKeyConstraintName: 'FK_raffle_tickets_participant',
        },
        { name: 'client_id', referencedColumnName: 'clientId' },
    ])
    participant?: Relation<RaffleParticipantRecord>;
}
