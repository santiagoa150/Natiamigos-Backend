import { Column, Entity, Index, OneToMany, PrimaryColumn } from 'typeorm';
import { NumericTransformer } from '@shared/infra/adapter/postgres/numeric.transformer';
import { NatilleraClientRecord } from './natillera-client.entity';

/**
 * NatilleraRecord represents the shape of a natillera row persisted in PostgreSQL.
 */
@Entity({ name: 'natilleras' })
@Index('IDX_natilleras_single_active', ['status'], { unique: true, where: '"status" = \'ACTIVE\'' })
export class NatilleraRecord {
    @PrimaryColumn({ type: 'varchar' })
    id!: string;

    @Column({ type: 'integer', unique: true })
    year!: number;

    @Column({ type: 'varchar' })
    status!: string;

    @Column({ name: 'management_fee', type: 'integer' })
    managementFee!: number;

    @Column({ name: 'minimum_monthly_contribution', type: 'integer' })
    minimumMonthlyContribution!: number;

    @Column({ name: 'penalty_free_days', type: 'integer' })
    penaltyFreeDays!: number;

    @Column({ name: 'late_penalty_per_week', type: 'integer' })
    latePenaltyPerWeek!: number;

    @Column({
        name: 'loan_interest_percentage',
        type: 'numeric',
        precision: 5,
        scale: 2,
        transformer: NumericTransformer,
    })
    loanInterestPercentage!: number;

    @Column({ name: 'client_limit', type: 'integer' })
    clientLimit!: number;

    @Column({ name: 'ticket_books_per_raffle', type: 'integer' })
    ticketBooksPerRaffle!: number;

    @Column({ name: 'ticket_price', type: 'integer' })
    ticketPrice!: number;

    @OneToMany(() => NatilleraClientRecord, (natilleraClient) => natilleraClient.natillera)
    clients?: NatilleraClientRecord[];
}
