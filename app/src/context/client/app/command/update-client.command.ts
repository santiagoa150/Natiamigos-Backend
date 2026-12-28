import { ICommand } from '@nestjs/cqrs';

/**
 * UpdateClientCommand carries the new name, phone and holder of an existing client.
 */
export class UpdateClientCommand implements ICommand {
    /**
     * @param id - The identifier of the client.
     * @param name - The new name of the client.
     * @param phone - The new phone number of the client; a missing or blank phone removes it.
     * @param holderId - The client it depends on from now on, or null for no one; unchanged when missing.
     */
    constructor(
        public readonly id: string,
        public readonly name: string,
        public readonly phone?: string | null,
        public readonly holderId?: unknown,
    ) {}
}
