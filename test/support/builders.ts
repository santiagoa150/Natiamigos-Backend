import { AuthSession } from '../../app/src/context/auth/domain/auth-session';
import { Client } from '../../app/src/context/client/domain/client';
import { Contribution, ContributionAudit } from '../../app/src/context/contribution/domain/contribution';
import { Natillera } from '../../app/src/context/natillera/domain/natillera';
import { Raffle, TICKETS_PER_BOOK } from '../../app/src/context/raffle/domain/raffle';
import type { RaffleData } from '../../app/src/context/raffle/domain/raffle';
import type { NatilleraTerms } from '../../app/src/context/natillera/domain/natillera';
import { Role } from '../../app/src/context/role/domain/role';
import { SystemModule } from '../../app/src/context/system-module/domain/system-module';
import type { UserSummary } from '../../app/src/context/user/app/query/get-user-summary.query';
import { User } from '../../app/src/context/user/domain/user';

/**
 * Domain objects with valid defaults for the unit tests; each test overrides only what it is about.
 */

export const TERMS: NatilleraTerms = {
    managementFee: 10_000,
    minimumMonthlyContribution: 50_000,
    penaltyFreeDays: 5,
    latePenaltyPerWeek: 2_000,
    loanInterestPercentage: 2.5,
    clientLimit: 3,
    ticketBooksPerRaffle: 9,
    ticketPrice: 20_000,
};

export function aNatillera(
    overrides: {
        id?: string;
        year?: number;
        status?: string;
        clientIds?: string[];
        terms?: Partial<NatilleraTerms>;
    } = {},
): Natillera {
    return Natillera.create(
        overrides.id ?? 'natillera-1',
        overrides.year ?? 2026,
        overrides.status ?? 'ACTIVE',
        { ...TERMS, ...overrides.terms },
        overrides.clientIds ?? ['client-1', 'client-2'],
    );
}

export function aClient(
    id = 'client-1',
    name = 'Ana Pérez',
    phone: string | null = '3001234567',
    holderId: string | null = null,
): Client {
    return Client.create(id, name, phone, holderId);
}

/** When the contributions of the builders were recorded, and the user that recorded them. */
export const RECORDED_AT = new Date('2026-03-05T14:30:00.000Z');
export const RECORDED_BY = 'user-1';

export function aContribution(
    month = 1,
    amount = 50_000,
    clientId = 'client-1',
    natilleraId = 'natillera-1',
): Contribution {
    return Contribution.create(
        natilleraId,
        clientId,
        month,
        amount,
        ContributionAudit.recordedBy(RECORDED_BY, RECORDED_AT),
    );
}

/** When the raffles of the builders were started, and the user that started them. */
export const RAFFLE_STARTED_AT = new Date('2026-03-01T14:30:00.000Z');
export const RAFFLE_STARTED_BY = 'user-1';

/** When the raffles of the builders closed their selection of numbers; they are in progress by default. */
export const RAFFLE_SELECTION_CLOSED_AT = new Date('2026-03-05T14:30:00.000Z');

/** The default split of the builders: the 900 tickets of 9 ticket books among 3 clients, 300 each. */
export const RAFFLE_DISTRIBUTION = {
    ticketsPerClient: 300,
    homogeneous: true,
    participants: [
        { clientId: 'client-1', tickets: 300 },
        { clientId: 'client-2', tickets: 300 },
        { clientId: 'client-3', tickets: 300 },
    ],
};

/** A raffle, in progress by default; every one of its numbers is assigned unless the overrides say otherwise. */
export function aRaffle(overrides: Partial<RaffleData> = {}): Raffle {
    const ticketBooks = overrides.ticketBooks ?? 9;
    return Raffle.create({
        id: 'raffle-1',
        natilleraId: 'natillera-1',
        startDate: '2026-03-01',
        drawDate: '2026-03-28',
        status: 'IN_PROGRESS',
        ticketBooks,
        ticketPrice: 20_000,
        distribution: RAFFLE_DISTRIBUTION,
        assignedTickets: ticketBooks * TICKETS_PER_BOOK,
        profit: null,
        createdAt: RAFFLE_STARTED_AT,
        createdBy: RAFFLE_STARTED_BY,
        selectionClosedAt: RAFFLE_SELECTION_CLOSED_AT,
        selectionClosedBy: RAFFLE_STARTED_BY,
        finishedAt: null,
        finishedBy: null,
        ...overrides,
    });
}

export function aUser(
    overrides: { id?: string; status?: string; role?: string; clientId?: string | null; password?: string } = {},
): User {
    return User.create(
        overrides.id ?? 'user-1',
        'Ana Pérez',
        'ana@natiamigos.test',
        overrides.password ?? 'hashed-password',
        overrides.status ?? 'ACTIVE',
        overrides.role ?? 'OWNER',
        overrides.clientId ?? null,
    );
}

export function aUserSummary(
    overrides: { id?: string; active?: boolean; role?: string; clientId?: string | null } = {},
): UserSummary {
    return {
        id: overrides.id ?? 'user-1',
        email: 'ana@natiamigos.test',
        active: overrides.active ?? true,
        role: overrides.role ?? 'OWNER',
        clientId: overrides.clientId ?? null,
    };
}

export function aRole(
    name = 'OWNER',
    modules: string[] = ['NATILLERA', 'CLIENTS'],
    defaultModule: string | null = 'NATILLERA',
    allModules = false,
): Role {
    return Role.create('role-1', name, allModules, modules, defaultModule);
}

export function aModule(name: string, icon = 'icon'): SystemModule {
    return SystemModule.create(`module-${name}`, name, icon, true);
}

/** When the sessions of the builders started, and how long they last. */
export const SESSION_STARTED_AT = new Date('2026-03-05T14:30:00.000Z');
export const SESSION_LIFETIME = 7 * 24 * 60 * 60 * 1000;

export function anAuthSession(
    overrides: { tokenHash?: string; userId?: string; persistent?: boolean } = {},
): AuthSession {
    return AuthSession.create(
        'session-1',
        overrides.userId ?? 'user-1',
        overrides.tokenHash ?? 'hash-1',
        null,
        null,
        overrides.persistent ?? false,
        SESSION_STARTED_AT,
        new Date(SESSION_STARTED_AT.getTime() + SESSION_LIFETIME),
        null,
    );
}
