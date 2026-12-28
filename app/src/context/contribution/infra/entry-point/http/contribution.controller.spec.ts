import type { CommandBus } from '@nestjs/cqrs';
import { aContribution, RECORDED_AT, RECORDED_BY } from '@test/support/builders';
import { fakeBus } from '@test/support/unit';
import { ClearContributionCommand } from '../../../app/command/clear-contribution.command';
import { RecordContributionCommand } from '../../../app/command/record-contribution.command';
import type { ClientStatement, Consolidated, UserStatement } from '../../../app/contribution.app';
import { GetClientStatementQuery } from '../../../app/query/get-client-statement.query';
import { GetConsolidatedQuery } from '../../../app/query/get-consolidated.query';
import { GetUserStatementQuery } from '../../../app/query/get-user-statement.query';
import type { AuthenticatedRequest } from '../../../../auth/infra/adapter/nestjs/jwt-auth.guard';
import { ContributionController } from './contribution.controller';
import { UserContributionController } from './user-contribution.controller';

const CLIENT = { id: 'client-1', name: 'Ana', phone: null, holder: null };
const DEPENDENT = { id: 'client-2', name: 'Luz', phone: null, holder: { id: 'client-1', name: 'Ana' } };
const AUDIT = {
    createdAt: RECORDED_AT.toISOString(),
    createdBy: RECORDED_BY,
    updatedAt: RECORDED_AT.toISOString(),
    updatedBy: RECORDED_BY,
};
const REQUEST = { user: { sub: 'user-2', email: 'a@b.co' } } as AuthenticatedRequest;
const STATEMENT: ClientStatement = {
    natillera: {
        id: 'natillera-1',
        year: 2026,
        status: 'ACTIVE',
        minimumMonthlyContribution: 50_000,
        ticketBooksPerRaffle: 9,
        ticketPrice: 20_000,
        clientIds: [],
    },
    client: CLIENT,
    contributions: [aContribution(1, 50_000)],
};
const STATEMENT_RESPONSE = {
    natillera: { id: 'natillera-1', year: 2026, status: 'ACTIVE', minimumMonthlyContribution: 50_000 },
    client: CLIENT,
    contributions: [{ month: 1, amount: 50_000, ...AUDIT }],
};

describe('ContributionController', () => {
    const consolidated: Consolidated = {
        natilleraId: 'natillera-1',
        clients: [{ client: CLIENT, contributions: [aContribution(2, 80_000)] }],
    };
    const commands = fakeBus<CommandBus>()
        .on(RecordContributionCommand, (command) =>
            aContribution(command.month, command.amount as number, command.clientId),
        )
        .on(ClearContributionCommand, () => undefined);
    const queries = fakeBus()
        .on(GetConsolidatedQuery, () => consolidated)
        .on(GetClientStatementQuery, () => STATEMENT);
    const controller = new ContributionController(commands, queries);

    it('gives the consolidated of a natillera', async () => {
        expect(await controller.getConsolidated('natillera-1')).toEqual({
            natilleraId: 'natillera-1',
            clients: [{ ...CLIENT, contributions: [{ month: 2, amount: 80_000, ...AUDIT }] }],
        });
    });

    it('gives the statement of a client', async () => {
        expect(await controller.getStatement('natillera-1', 'client-1')).toEqual(STATEMENT_RESPONSE);
        expect(queries.sent(GetClientStatementQuery)[0]).toEqual(
            new GetClientStatementQuery('natillera-1', 'client-1'),
        );
    });

    it('records a contribution on behalf of the authenticated user', async () => {
        expect(await controller.record('natillera-1', 'client-1', 5, { amount: 90_000 }, REQUEST)).toEqual({
            natilleraId: 'natillera-1',
            clientId: 'client-1',
            month: 5,
            amount: 90_000,
            ...AUDIT,
        });
        expect(commands.sent(RecordContributionCommand).at(-1)?.userId).toBe('user-2');
    });

    it('records nothing when the body has no amount, leaving the check to the domain', async () => {
        await controller.record('natillera-1', 'client-1', 5, undefined as never, REQUEST);

        expect(commands.sent(RecordContributionCommand).at(-1)?.amount).toBeUndefined();
    });

    it('clears a contribution on behalf of the authenticated user', async () => {
        await controller.clear('natillera-1', 'client-1', 5, REQUEST);

        expect(commands.sent(ClearContributionCommand)[0]).toEqual(
            new ClearContributionCommand('natillera-1', 'client-1', 5, 'user-2'),
        );
    });
});

describe('UserContributionController', () => {
    it("gives the statement of the user's own client, with its dependents'", async () => {
        const statement: UserStatement = {
            ...STATEMENT,
            dependents: [{ ...STATEMENT, client: DEPENDENT, contributions: [] }],
        };
        const queries = fakeBus().on(GetUserStatementQuery, () => statement);
        const controller = new UserContributionController(queries);

        expect(await controller.getOwn(REQUEST)).toEqual({
            ...STATEMENT_RESPONSE,
            dependents: [{ ...STATEMENT_RESPONSE, client: DEPENDENT, contributions: [] }],
        });
        expect(queries.sent(GetUserStatementQuery)[0].userId).toBe('user-2');
    });
});
