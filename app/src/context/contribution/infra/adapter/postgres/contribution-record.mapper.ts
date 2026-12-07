import { Contribution } from '../../../domain/contribution';
import { ContributionRecord } from './contribution.entity';

/**
 * ContributionRecordMapper converts between the Contribution domain entity and its persistence representation.
 */
export class ContributionRecordMapper {
    /**
     * Creates a Contribution domain entity from a ContributionRecord.
     * @param record - The ContributionRecord to convert.
     * @returns The resulting Contribution domain entity.
     */
    public create(record: ContributionRecord): Contribution {
        return Contribution.create(record.natilleraId, record.clientId, record.month, record.amount);
    }

    /**
     * Normalizes a Contribution domain entity into its ContributionRecord representation.
     * @param domain - The Contribution domain entity to convert.
     * @returns The resulting ContributionRecord.
     */
    public normalize(domain: Contribution): ContributionRecord {
        const record = new ContributionRecord();
        record.natilleraId = domain.natilleraId.toString();
        record.clientId = domain.clientId.toString();
        record.month = domain.month.toNumber();
        record.amount = domain.amount.toNumber();
        return record;
    }
}
