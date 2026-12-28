import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { QueryBus } from '@nestjs/cqrs';
import { Exception } from '@shared/domain/error/exception';
import { LOCK_REPOSITORY } from '@shared/domain/port/lock.repository';
import type { LockRepository } from '@shared/domain/port/lock.repository';
import { IdValueObject } from '@shared/domain/value-object/id.value-object';
import { GetClientDependentsQuery } from '../../client/app/query/get-client-dependents.query';
import { GetClientsByIdsQuery } from '../../client/app/query/get-clients-by-ids.query';
import type { ClientSummary } from '../../client/app/query/get-clients-by-ids.query';
import { EnsureNatilleraAcceptsContributionQuery } from '../../natillera/app/query/ensure-natillera-accepts-contribution.query';
import { GetActiveNatilleraSummaryQuery } from '../../natillera/app/query/get-active-natillera-summary.query';
import { GetNatilleraClientIdsQuery } from '../../natillera/app/query/get-natillera-client-ids.query';
import { GetNatilleraSummaryQuery } from '../../natillera/app/query/get-natillera-summary.query';
import { natilleraClientLockKey } from '../../natillera/app/natillera-client.lock';
import type { NatilleraSummary } from '../../natillera/app/query/get-natillera-summary.query';
import { GetUserSummaryQuery } from '../../user/app/query/get-user-summary.query';
import type { UserSummary } from '../../user/app/query/get-user-summary.query';
import { Contribution, ContributionSlot } from '../domain/contribution';
import { ContributionErrorCodes, ContributionErrorMessages } from '../domain/error/contribution-error.constant';
import { CONTRIBUTION_REPOSITORY } from '../domain/port/contribution.repository';
import type { ContributionRepository } from '../domain/port/contribution.repository';

/**
 * ConsolidatedClient is one client of a natillera with the contributions it has made, by month.
 */
export interface ConsolidatedClient {
    readonly client: ClientSummary;
    /** Ordered by month. */
    readonly contributions: readonly Contribution[];
}

/**
 * Consolidated is the contributions of every client of a natillera, month by month: the natillera's ledger.
 */
export interface Consolidated {
    readonly natilleraId: string;
    /**
     * Every client of the natillera, ordered by name with each dependent right below its holder, even those that have
     * not contributed yet.
     */
    readonly clients: readonly ConsolidatedClient[];
}

/**
 * ClientStatement is what a client contributed to a natillera, month by month, with the natillera and the client.
 */
export interface ClientStatement {
    readonly natillera: NatilleraSummary;
    readonly client: ClientSummary;
    /** Ordered by month; months without contribution are left out. */
    readonly contributions: readonly Contribution[];
}

/**
 * UserStatement is what the client of a user contributed to a natillera, with what the clients that depend on it
 * contributed: its holder's user sees the contributions of a dependent.
 */
export interface UserStatement extends ClientStatement {
    /** The statements of its dependents that take part in the natillera, ordered by name. */
    readonly dependents: readonly ClientStatement[];
}

/**
 * ContributionApp orchestrates the contribution use cases.
 */
@Injectable()
export class ContributionApp {
    private readonly _logger = new Logger(ContributionApp.name);

    /**
     * @param _repository - The repository used to persist and query contributions.
     * @param _queryBus - The query bus used to ask the natillera context about its natilleras, the client context
     * about its clients and the user context about its users.
     * @param _lockRepository - Keeps recording a contribution from running at the same time as removing its client from
     * the natillera.
     */
    constructor(
        @Inject(CONTRIBUTION_REPOSITORY) private readonly _repository: ContributionRepository,
        private readonly _queryBus: QueryBus,
        @Inject(LOCK_REPOSITORY) private readonly _lockRepository: LockRepository,
    ) {}

    /**
     * Finds the contributions of every client of a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @throws Exception (404) if the natillera does not exist.
     */
    public async getConsolidated(natilleraId: string): Promise<Consolidated> {
        const clientIds = await this._queryBus.execute<GetNatilleraClientIdsQuery, string[] | null>(
            new GetNatilleraClientIdsQuery(natilleraId),
        );
        if (clientIds === null) {
            throw new Exception(ContributionErrorMessages.natilleraNotFound(natilleraId), HttpStatus.NOT_FOUND);
        }

        const [clients, contributions] = await Promise.all([
            this._queryBus.execute<GetClientsByIdsQuery, ClientSummary[]>(new GetClientsByIdsQuery(clientIds)),
            this._repository.getByNatillera(new IdValueObject(natilleraId)),
        ]);
        const byClient = new Map<string, Contribution[]>();
        for (const contribution of contributions) {
            const clientId = contribution.clientId.toString();
            byClient.set(clientId, [...(byClient.get(clientId) ?? []), contribution]);
        }

        return {
            natilleraId,
            clients: clients.map((client) => ({
                client,
                contributions: (byClient.get(client.id) ?? []).sort((a, b) => a.month.toNumber() - b.month.toNumber()),
            })),
        };
    }

    /**
     * Finds what a client contributed to a natillera, month by month.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @throws Exception (404) if the natillera or the client do not exist, or the client does not take part in it.
     */
    public async getStatement(natilleraId: string, clientId: string): Promise<ClientStatement> {
        const natillera = await this._queryBus.execute<GetNatilleraSummaryQuery, NatilleraSummary | null>(
            new GetNatilleraSummaryQuery(natilleraId),
        );
        if (!natillera) {
            throw new Exception(ContributionErrorMessages.natilleraNotFound(natilleraId), HttpStatus.NOT_FOUND);
        }
        return this.statementOf(natillera, clientId);
    }

    /**
     * Finds what the client a user is linked to contributed to the active natillera, and what the clients that depend on
     * it and take part in it contributed. Clients only see the active natillera: what they contributed to past ones is
     * not kept for them.
     * @param userId - The identifier of the user.
     * @throws Exception (404) if the user is not linked to a client, no natillera is active or the client does not take
     * part in it; each with its code.
     */
    public async getStatementOfUser(userId: string): Promise<UserStatement> {
        const user = await this._queryBus.execute<GetUserSummaryQuery, UserSummary | null>(
            new GetUserSummaryQuery(userId),
        );
        const clientId = user?.clientId;
        if (!clientId) {
            throw new Exception(
                ContributionErrorMessages.userWithoutClient(),
                HttpStatus.NOT_FOUND,
                undefined,
                ContributionErrorCodes.userWithoutClient,
            );
        }

        const natillera = await this._queryBus.execute<GetActiveNatilleraSummaryQuery, NatilleraSummary | null>(
            new GetActiveNatilleraSummaryQuery(),
        );
        if (!natillera) {
            throw new Exception(
                ContributionErrorMessages.noActiveNatillera(),
                HttpStatus.NOT_FOUND,
                undefined,
                ContributionErrorCodes.noActiveNatillera,
            );
        }
        const [statement, dependents] = await Promise.all([
            this.statementOf(natillera, clientId),
            this._queryBus.execute<GetClientDependentsQuery, ClientSummary[]>(new GetClientDependentsQuery(clientId)),
        ]);
        const natilleraId = new IdValueObject(natillera.id);
        const joined = dependents.filter((dependent) => natillera.clientIds.includes(dependent.id));
        const statements = await Promise.all(
            joined.map(async (client) => ({
                natillera,
                client,
                contributions: await this._repository.getByClient(natilleraId, new IdValueObject(client.id)),
            })),
        );
        return { ...statement, dependents: statements };
    }

    private async statementOf(natillera: NatilleraSummary, clientId: string): Promise<ClientStatement> {
        if (!natillera.clientIds.includes(clientId)) {
            throw new Exception(
                ContributionErrorMessages.clientNotInNatillera(clientId, natillera.year),
                HttpStatus.NOT_FOUND,
                undefined,
                ContributionErrorCodes.clientNotInNatillera,
            );
        }

        const [[client], contributions] = await Promise.all([
            this._queryBus.execute<GetClientsByIdsQuery, ClientSummary[]>(new GetClientsByIdsQuery([clientId])),
            this._repository.getByClient(new IdValueObject(natillera.id), new IdValueObject(clientId)),
        ]);
        if (!client) {
            throw new Exception(ContributionErrorMessages.clientNotFound(clientId), HttpStatus.NOT_FOUND);
        }
        return { natillera, client, contributions };
    }

    /**
     * Records how much a client contributed to a natillera in a month, replacing the amount it had. The check and the
     * save hold the natillera-client lock, so the client is not removed from the natillera in between.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @param month - The month, from 1 (January) to 11 (November).
     * @param amount - The amount, in pesos.
     * @param userId - The identifier of the user recording it.
     * @returns The contribution as stored: if the month had one, it keeps who first recorded it and when.
     * @throws Exception (400) if the month or the amount are not valid.
     * @throws Exception (404) if the natillera does not exist.
     * @throws Exception (409) if the natillera is finished, the client does not take part in it or the client is being
     * removed from it for too long.
     */
    public async record(
        natilleraId: string,
        clientId: unknown,
        month: unknown,
        amount: unknown,
        userId: string,
    ): Promise<Contribution> {
        const contribution = Contribution.record(ContributionSlot.create(natilleraId, clientId, month), amount, userId);
        const lockKey = natilleraClientLockKey(natilleraId, contribution.clientId.toString());
        const stored = await this._lockRepository.runExclusive(lockKey, async () => {
            await this.ensureCanChange(contribution.slot);
            return this._repository.save(contribution);
        });
        this._logger.log(
            `Contribution of client ${contribution.clientId.toString()} for month ${contribution.month.toNumber()} ` +
                `recorded in natillera ${natilleraId} by user ${userId}.`,
        );
        return stored;
    }

    /**
     * Deletes the contribution of a client to a natillera for a month. Deleting one that does not exist changes nothing.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     * @param month - The month, from 1 (January) to 11 (November).
     * @param userId - The identifier of the user deleting it, which is logged.
     * @throws Exception (400) if the month is not valid.
     * @throws Exception (404) if the natillera does not exist.
     * @throws Exception (409) if the natillera is finished or the client does not take part in it.
     */
    public async clear(natilleraId: string, clientId: unknown, month: unknown, userId: string): Promise<void> {
        const slot = ContributionSlot.create(natilleraId, clientId, month);
        await this.ensureCanChange(slot);

        await this._repository.delete(slot);
        this._logger.log(
            `Contribution of client ${slot.clientId.toString()} for month ${slot.month.toNumber()} deleted in ` +
                `natillera ${natilleraId} by user ${userId}.`,
        );
    }

    /**
     * Whether a client has contributed to a natillera.
     * @param natilleraId - The identifier of the natillera.
     * @param clientId - The identifier of the client.
     */
    public async hasContributions(natilleraId: string, clientId: string): Promise<boolean> {
        return this._repository.existsForClient(new IdValueObject(natilleraId), new IdValueObject(clientId));
    }

    private async ensureCanChange(slot: ContributionSlot): Promise<void> {
        await this._queryBus.execute(
            new EnsureNatilleraAcceptsContributionQuery(slot.natilleraId.toString(), slot.clientId.toString()),
        );
    }
}
