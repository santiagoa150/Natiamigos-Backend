import { ICommand } from '@nestjs/cqrs';

/**
 * AddClientToActiveNatilleraCommand asks to add an existing client to the active natillera.
 */
export class AddClientToActiveNatilleraCommand implements ICommand {
    /**
     * @param clientId - The identifier of the client.
     */
    constructor(public readonly clientId: string) {}
}
