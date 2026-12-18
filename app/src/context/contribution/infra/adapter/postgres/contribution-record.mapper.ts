import { Contribution, ContributionAudit } from '../../../domain/contribution';
import { ContributionRecord } from './contribution.entity';
import type { ContributionRow } from './contribution.entity';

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
        return Contribution.create(
            record.natilleraId,
            record.clientId,
            record.month,
            record.amount,
            ContributionAudit.create(record.createdAt, record.createdBy, record.updatedAt, record.updatedBy),
        );
    }

    /**
     * Creates a Contribution domain entity from a row PostgreSQL returned.
     * @param row - The row to convert.
     * @returns The resulting Contribution domain entity.
     */
    public fromRow(row: ContributionRow): Contribution {
        return Contribution.create(
            row.natillera_id,
            row.client_id,
            row.month,
            row.amount,
            ContributionAudit.create(row.created_at, row.created_by, row.updated_at, row.updated_by),
        );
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
        record.createdAt = domain.audit.createdAt.toDate();
        record.createdBy = domain.audit.createdBy.toString();
        record.updatedAt = domain.audit.updatedAt.toDate();
        record.updatedBy = domain.audit.updatedBy.toString();
        return record;
    }
}
