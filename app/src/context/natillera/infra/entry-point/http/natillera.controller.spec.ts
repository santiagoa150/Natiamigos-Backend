import type { CommandBus } from '@nestjs/cqrs';
import { aNatillera } from '@test/support/builders';
import { fakeBus } from '@test/support/unit';
import { AddClientToActiveNatilleraCommand } from '../../../app/command/add-client-to-active-natillera.command';
import { CreateNatilleraCommand } from '../../../app/command/create-natillera.command';
import { FinishNatilleraCommand } from '../../../app/command/finish-natillera.command';
import { RemoveClientFromActiveNatilleraCommand } from '../../../app/command/remove-client-from-active-natillera.command';
import { GetNatillerasQuery } from '../../../app/query/get-natilleras.query';
import { NatilleraController } from './natillera.controller';
import type { CreateNatilleraRequest } from './request/create-natillera.request';

describe('NatilleraController', () => {
    const natillera = aNatillera();
    const commands = fakeBus<CommandBus>()
        .on(CreateNatilleraCommand, () => natillera)
        .on(FinishNatilleraCommand, () => natillera)
        .on(AddClientToActiveNatilleraCommand, () => natillera)
        .on(RemoveClientFromActiveNatilleraCommand, () => natillera);
    const queries = fakeBus().on(GetNatillerasQuery, () => [natillera]);
    const controller = new NatilleraController(commands, queries);
    const response = {
        id: 'natillera-1',
        year: 2026,
        status: 'ACTIVE',
        managementFee: 10_000,
        minimumMonthlyContribution: 50_000,
        penaltyFreeDays: 5,
        latePenaltyPerWeek: 2_000,
        loanInterestPercentage: 2.5,
        clientLimit: 3,
        ticketBooksPerRaffle: 9,
        ticketPrice: 20_000,
        clientIds: ['client-1', 'client-2'],
    };

    it('lists the natilleras', async () => {
        expect(await controller.getAll()).toEqual([response]);
    });

    it('creates a natillera with the terms of the request', async () => {
        const terms = {
            managementFee: 10_000,
            minimumMonthlyContribution: 50_000,
            penaltyFreeDays: 5,
            latePenaltyPerWeek: 2_000,
            loanInterestPercentage: 2.5,
            clientLimit: 3,
            ticketBooksPerRaffle: 9,
            ticketPrice: 20_000,
        };
        const request: CreateNatilleraRequest = { year: 2026, status: 'ACTIVE', clientIds: ['client-1'], ...terms };

        expect(await controller.create(request)).toEqual(response);
        expect(commands.sent(CreateNatilleraCommand)[0]).toEqual(
            new CreateNatilleraCommand(2026, terms, ['client-1'], 'ACTIVE'),
        );
    });

    it('finishes a natillera', async () => {
        expect(await controller.finish(2026)).toEqual(response);
        expect(commands.sent(FinishNatilleraCommand)[0].year).toBe(2026);
    });

    it('adds and removes clients of the active natillera', async () => {
        expect(await controller.addClientToActive('client-3')).toEqual(response);
        expect(await controller.removeClientFromActive('client-3')).toEqual(response);
        expect(commands.sent(AddClientToActiveNatilleraCommand)[0].clientId).toBe('client-3');
        expect(commands.sent(RemoveClientFromActiveNatilleraCommand)[0].clientId).toBe('client-3');
    });
});
