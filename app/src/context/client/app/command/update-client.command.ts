import { ICommand } from '@nestjs/cqrs';

/**
 * UpdateClientCommand carries the new name and phone of an existing client.
 */
export class UpdateClientCommand implements ICommand {
    /**
     * @param id - The identifier of the client.
     * @param name - The new name of the client.
     * @param phone - The new phone number of the client; a missing or blank phone removes it.
     */
    constructor(
        public readonly id: string,
        public readonly name: string,
        public readonly phone?: string | null,
    ) {}
}
