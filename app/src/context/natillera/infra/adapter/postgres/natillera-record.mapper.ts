import { Natillera } from '../../../domain/natillera';
import { NatilleraClientRecord } from './natillera-client.entity';
import { NatilleraRecord } from './natillera.entity';

/**
 * NatilleraRecordMapper converts between the Natillera domain entity and its persistence representation.
 */
export class NatilleraRecordMapper {
    /**
     * Creates a Natillera domain entity from a NatilleraRecord loaded with its clients.
     * @param record - The NatilleraRecord to convert.
     * @returns The resulting Natillera domain entity.
     */
    public create(record: NatilleraRecord): Natillera {
        return Natillera.create(
            record.id,
            record.year,
            record.status,
            {
                managementFee: record.managementFee,
                minimumMonthlyContribution: record.minimumMonthlyContribution,
                penaltyFreeDays: record.penaltyFreeDays,
                latePenaltyPerWeek: record.latePenaltyPerWeek,
                loanInterestPercentage: record.loanInterestPercentage,
                clientLimit: record.clientLimit,
                ticketBooksPerRaffle: record.ticketBooksPerRaffle,
                ticketPrice: record.ticketPrice,
            },
            (record.clients ?? []).map((natilleraClient) => natilleraClient.clientId),
        );
    }

    /**
     * Normalizes a Natillera domain entity into its NatilleraRecord representation, without its clients
     * (see normalizeClients).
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
        record.clientLimit = domain.clientLimit.toNumber();
        record.ticketBooksPerRaffle = domain.ticketBooksPerRaffle.toNumber();
        record.ticketPrice = domain.ticketPrice.toNumber();
        return record;
    }

    /**
     * Normalizes the clients of a Natillera domain entity into their NatilleraClientRecord representation.
     * @param domain - The Natillera domain entity whose clients are converted.
     * @returns One NatilleraClientRecord per client.
     */
    public normalizeClients(domain: Natillera): NatilleraClientRecord[] {
        return domain.clientIds.map((clientId) => {
            const record = new NatilleraClientRecord();
            record.natilleraId = domain.id.toString();
            record.clientId = clientId.toString();
            return record;
        });
    }
}
