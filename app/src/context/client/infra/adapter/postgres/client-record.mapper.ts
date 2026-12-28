import { Client } from '../../../domain/client';
import { ClientRecord } from './client.entity';

/**
 * ClientRecordMapper converts between the Client domain entity and its persistence representation.
 */
export class ClientRecordMapper {
    /**
     * Creates a Client domain entity from a ClientRecord.
     * @param record - The ClientRecord to convert.
     * @returns The resulting Client domain entity.
     */
    public create(record: ClientRecord): Client {
        return Client.create(record.id, record.name, record.phone, record.holderId);
    }

    /**
     * Normalizes a Client domain entity into its ClientRecord representation.
     * @param domain - The Client domain entity to convert.
     * @returns The resulting ClientRecord.
     */
    public normalize(domain: Client): ClientRecord {
        const record = new ClientRecord();
        record.id = domain.id.toString();
        record.name = domain.name.toString();
        record.phone = domain.phone?.toString() ?? null;
        record.holderId = domain.holderId?.toString() ?? null;
        return record;
    }
}
