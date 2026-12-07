import { Natillera } from '../../../domain/natillera';
import { NatilleraRecord } from './natillera.entity';

/**
 * NatilleraRecordMapper converts between the Natillera domain entity and its persistence representation.
 */
export class NatilleraRecordMapper {
    /**
     * Creates a Natillera domain entity from a NatilleraRecord.
     * @param record - The NatilleraRecord to convert.
     * @returns The resulting Natillera domain entity.
     */
    public create(record: NatilleraRecord): Natillera {
        return Natillera.create(record.id, record.year, record.status, {
            managementFee: record.managementFee,
            minimumMonthlyContribution: record.minimumMonthlyContribution,
            penaltyFreeDays: record.penaltyFreeDays,
            latePenaltyPerWeek: record.latePenaltyPerWeek,
            loanInterestPercentage: record.loanInterestPercentage,
        });
    }

    /**
     * Normalizes a Natillera domain entity into its NatilleraRecord representation.
     * @param domain - The Natillera domain entity to convert.
     * @returns The resulting NatilleraRecord.
     */
    public normalize(domain: Natillera): NatilleraRecord {
        const record = new NatilleraRecord();
        record.id = domain.id.toString();
        record.year = domain.year.toNumber();
        record.status = domain.status.toString();
        record.managementFee = domain.managementFee.toNumber();
        record.minimumMonthlyContribution = domain.minimumMonthlyContribution.toNumber();
        record.penaltyFreeDays = domain.penaltyFreeDays.toNumber();
        record.latePenaltyPerWeek = domain.latePenaltyPerWeek.toNumber();
        record.loanInterestPercentage = domain.loanInterestPercentage.toNumber();
        return record;
    }
}
