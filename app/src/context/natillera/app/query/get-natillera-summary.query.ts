import { IQuery } from '@nestjs/cqrs';

/**
 * NatilleraSummary is what other contexts read of a natillera.
 */
export interface NatilleraSummary {
    readonly id: string;
    readonly year: number;
    /** ACTIVE while its year runs, FINISHED once closed. */
    readonly status: string;
    /** The minimum contribution each member pays every month, in Colombian pesos. */
    readonly minimumMonthlyContribution: number;
    /** The identifiers of the clients that take part in it. */
    readonly clientIds: readonly string[];
}

/**
 * GetNatilleraSummaryQuery asks for the summary of a natillera.
 */
export class GetNatilleraSummaryQuery implements IQuery {
    /**
     * @param natilleraId - The identifier of the natillera.
     */
    constructor(public readonly natilleraId: string) {}
}
