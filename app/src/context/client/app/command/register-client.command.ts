import { ICommand } from '@nestjs/cqrs';

/**
 * RegisterClientCommand carries the data needed to register a new client.
 */
export class RegisterClientCommand implements ICommand {
    /**
     * @param name - The name of the client.
     * @param phone - The phone number of the client; optional.
     * @param joinActiveNatillera - Whether the client also joins the active natillera.
     * @param holderId - The identifier of the client it depends on; it depends on no one when missing or null.
     */
    constructor(
        public readonly name: string,
        public readonly phone?: string | null,
        public readonly joinActiveNatillera = false,
        public readonly holderId?: unknown,
    ) {}
}
