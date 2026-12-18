import { mockOf } from '@test/support/unit';
import { ClearContributionCommandHandler } from './command/clear-contribution.command-handler';
import { ClearContributionCommand } from './command/clear-contribution.command';
import { RecordContributionCommandHandler } from './command/record-contribution.command-handler';
import { RecordContributionCommand } from './command/record-contribution.command';
import { ContributionApp } from './contribution.app';
import { ClientHasContributionsQueryHandler } from './query/client-has-contributions.query-handler';
import { ClientHasContributionsQuery } from './query/client-has-contributions.query';
import { GetClientStatementQueryHandler } from './query/get-client-statement.query-handler';
import { GetClientStatementQuery } from './query/get-client-statement.query';
import { GetConsolidatedQueryHandler } from './query/get-consolidated.query-handler';
import { GetConsolidatedQuery } from './query/get-consolidated.query';
import { GetUserStatementQueryHandler } from './query/get-user-statement.query-handler';
import { GetUserStatementQuery } from './query/get-user-statement.query';

describe('contribution handlers', () => {
    const app = mockOf<ContributionApp>(
        'record',
        'clear',
        'hasContributions',
        'getStatement',
        'getConsolidated',
        'getStatementOfUser',
    );
    const contributionApp = app as unknown as ContributionApp;

    it.each([
        [
            'RecordContribution',
            () =>
                new RecordContributionCommandHandler(contributionApp).execute(
                    new RecordContributionCommand('n', 'c', 2, 100, 'u'),
                ),
            app.record,
            ['n', 'c', 2, 100, 'u'],
        ],
        [
            'ClearContribution',
            () =>
                new ClearContributionCommandHandler(contributionApp).execute(
                    new ClearContributionCommand('n', 'c', 2, 'u'),
                ),
            app.clear,
            ['n', 'c', 2, 'u'],
        ],
        [
            'ClientHasContributions',
            () =>
                new ClientHasContributionsQueryHandler(contributionApp).execute(
                    new ClientHasContributionsQuery('n', 'c'),
                ),
            app.hasContributions,
            ['n', 'c'],
        ],
        [
            'GetClientStatement',
            () => new GetClientStatementQueryHandler(contributionApp).execute(new GetClientStatementQuery('n', 'c')),
            app.getStatement,
            ['n', 'c'],
        ],
        [
            'GetConsolidated',
            () => new GetConsolidatedQueryHandler(contributionApp).execute(new GetConsolidatedQuery('n')),
            app.getConsolidated,
            ['n'],
        ],
        [
            'GetUserStatement',
            () => new GetUserStatementQueryHandler(contributionApp).execute(new GetUserStatementQuery('u')),
            app.getStatementOfUser,
            ['u'],
        ],
    ])('%s delegates to ContributionApp', async (_name, run, method: jest.Mock, args) => {
        method.mockResolvedValue('result');

        const result = await run();

        expect(method).toHaveBeenCalledWith(...args);
        if (result !== undefined) {
            expect(result).toBe('result');
        }
    });
});
