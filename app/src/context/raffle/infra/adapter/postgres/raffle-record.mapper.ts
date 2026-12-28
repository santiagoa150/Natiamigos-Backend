import { Raffle } from '../../../domain/raffle';
import { RaffleParticipantRecord } from './raffle-participant.entity';
import { RaffleRecord } from './raffle.entity';

/**
 * RaffleRecordMapper converts between the Raffle domain entity and its persistence representation.
 */
export class RaffleRecordMapper {
    /**
     * Creates a Raffle domain entity from a RaffleRecord loaded with its participants and the count of its assigned
     * tickets.
     * @param record - The RaffleRecord to convert.
     * @returns The resulting Raffle domain entity.
     */
    public create(record: RaffleRecord): Raffle {
        return Raffle.create({
            id: record.id,
            natilleraId: record.natilleraId,
            startDate: record.startDate,
            drawDate: record.drawDate,
            status: record.status,
            ticketBooks: record.ticketBooks,
            ticketPrice: record.ticketPrice,
            distribution: {
                ticketsPerClient: record.ticketsPerClient,
                homogeneous: record.homogeneous,
                participants: (record.participants ?? []).map((participant) => ({
                    clientId: participant.clientId,
                    tickets: participant.tickets,
                })),
            },
            assignedTickets: record.assignedTickets,
            profit: record.profit,
            createdAt: record.createdAt,
            createdBy: record.createdBy,
            selectionClosedAt: record.selectionClosedAt,
            selectionClosedBy: record.selectionClosedBy,
            finishedAt: record.finishedAt,
            finishedBy: record.finishedBy,
        });
    }

    /**
     * Normalizes a Raffle domain entity into its RaffleRecord representation, without its participants nor the count of
     * its assigned tickets, which is never saved.
     * @param domain - The Raffle domain entity to convert.
     * @returns The resulting RaffleRecord.
     */
    public normalize(domain: Raffle): RaffleRecord {
        const record = new RaffleRecord();
        record.id = domain.id.toString();
        record.natilleraId = domain.natilleraId.toString();
        record.startDate = domain.startDate.toString();
        record.drawDate = domain.drawDate.toString();
        record.status = domain.status.toString();
        record.ticketBooks = domain.ticketBooks.toNumber();
        record.ticketPrice = domain.ticketPrice.toNumber();
        record.ticketsPerClient = domain.distribution.ticketsPerClient.toNumber();
        record.homogeneous = domain.distribution.homogeneous;
        record.profit = domain.profit?.toNumber() ?? null;
        record.createdAt = domain.createdAt.toDate();
        record.createdBy = domain.createdBy.toString();
        record.selectionClosedAt = domain.selectionClosedAt?.toDate() ?? null;
        record.selectionClosedBy = domain.selectionClosedBy?.toString() ?? null;
        record.finishedAt = domain.finishedAt?.toDate() ?? null;
        record.finishedBy = domain.finishedBy?.toString() ?? null;
        return record;
    }

    /**
     * Normalizes the participants of a Raffle domain entity into their RaffleParticipantRecord representation.
     * @param domain - The Raffle domain entity whose participants to convert.
     * @returns One record per participant.
     */
    public normalizeParticipants(domain: Raffle): RaffleParticipantRecord[] {
        return domain.distribution.participants.map((participant) => {
            const record = new RaffleParticipantRecord();
            record.raffleId = domain.id.toString();
            record.clientId = participant.clientId.toString();
            record.tickets = participant.tickets.toNumber();
            return record;
        });
    }
}
