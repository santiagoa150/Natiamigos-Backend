import { ICommand } from '@nestjs/cqrs';

/**
 * RemoveClientFromActiveNatilleraCommand asks to remove a client from the active natillera.
 */
export class RemoveClientFromActiveNatilleraCommand implements ICommand {
    /**
     * @param clientId - The identifier of the client.
     */
    constructor(public readonly clientId: string) {}
}
