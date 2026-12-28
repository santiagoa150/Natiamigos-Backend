import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { RaffleRecord } from './raffle.entity';

/**
 * RaffleParticipantRecord represents a client that takes part in a raffle, persisted in PostgreSQL, with the tickets
 * it sells. The client is referenced by its identifier, owned by the client context, so it has no foreign key.
 */
@Entity({ name: 'raffle_participants' })
export class RaffleParticipantRecord {
    @PrimaryColumn({ name: 'raffle_id', type: 'varchar', primaryKeyConstraintName: 'PK_raffle_participants' })
    raffleId!: string;

    @PrimaryColumn({ name: 'client_id', type: 'varchar', primaryKeyConstraintName: 'PK_raffle_participants' })
    clientId!: string;

    @Column({ type: 'integer' })
    tickets!: number;

    @ManyToOne(() => RaffleRecord, (raffle) => raffle.participants, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'raffle_id', foreignKeyConstraintName: 'FK_raffle_participants_raffle_id' })
    raffle?: Relation<RaffleRecord>;
}
