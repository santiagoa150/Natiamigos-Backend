import { Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { NatilleraRecord } from './natillera.entity';

/**
 * NatilleraClientRecord represents a client that takes part in a natillera, persisted in PostgreSQL. The client is
 * referenced by its identifier, owned by the client context.
 */
@Entity({ name: 'natillera_clients' })
@Index('IDX_natillera_clients_client_id', ['clientId'])
export class NatilleraClientRecord {
    @PrimaryColumn({ name: 'natillera_id', type: 'varchar' })
    natilleraId!: string;

    @PrimaryColumn({ name: 'client_id', type: 'varchar' })
    clientId!: string;

    @ManyToOne(() => NatilleraRecord, (natillera) => natillera.clients, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'natillera_id' })
    natillera!: Relation<NatilleraRecord>;
}
