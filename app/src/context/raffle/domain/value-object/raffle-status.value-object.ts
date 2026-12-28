import { HttpStatus } from '@nestjs/common';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { Exception } from '@shared/domain/error/exception';
import { RaffleErrorMessages } from '../error/raffle-error.constant';

/**
 * RaffleStatus enumerates the states of a raffle, in the order it goes through them: it is SELECTING_NUMBERS from when
 * it starts, while its clients choose their numbers; IN_PROGRESS once someone closes the selection, while its tickets
 * are sold; and FINISHED once someone finishes it, with its profit. A raffle that is not finished is open.
 */
export enum RaffleStatus {
    SELECTING_NUMBERS = 'SELECTING_NUMBERS',
    IN_PROGRESS = 'IN_PROGRESS',
    FINISHED = 'FINISHED',
}

/** The statuses of an open raffle: one that is not finished. A natillera has at most one open raffle. */
export const OPEN_RAFFLE_STATUSES: readonly RaffleStatus[] = [RaffleStatus.SELECTING_NUMBERS, RaffleStatus.IN_PROGRESS];

/**
 * RaffleStatusValueObject encapsulates the status of a raffle.
 */
export class RaffleStatusValueObject extends StringValueObject {
    /**
     * Creates a new instance of RaffleStatusValueObject with the provided value.
     * @param value - The status to be encapsulated.
     * @throws Exception (400) if it is not a raffle status.
     */
    public static create(value: string): RaffleStatusValueObject {
        if (!Object.values(RaffleStatus).includes(value as RaffleStatus)) {
            throw new Exception(
                RaffleErrorMessages.invalidStatus(value, Object.values(RaffleStatus)),
                HttpStatus.BAD_REQUEST,
            );
        }
        return new RaffleStatusValueObject(value);
    }

    /**
     * Creates a new RaffleStatusValueObject with the SELECTING_NUMBERS status, the one a raffle starts with.
     */
    public static createSelectingNumbers(): RaffleStatusValueObject {
        return new RaffleStatusValueObject(RaffleStatus.SELECTING_NUMBERS);
    }

    /**
     * Creates a new RaffleStatusValueObject with the IN_PROGRESS status.
     */
    public static createInProgress(): RaffleStatusValueObject {
        return new RaffleStatusValueObject(RaffleStatus.IN_PROGRESS);
    }

    /**
     * Creates a new RaffleStatusValueObject with the FINISHED status.
     */
    public static createFinished(): RaffleStatusValueObject {
        return new RaffleStatusValueObject(RaffleStatus.FINISHED);
    }

    /**
     * Whether the status is SELECTING_NUMBERS.
     */
    public isSelectingNumbers(): boolean {
        return this.value === String(RaffleStatus.SELECTING_NUMBERS);
    }

    /**
     * Whether the status is IN_PROGRESS.
     */
    public isInProgress(): boolean {
        return this.value === String(RaffleStatus.IN_PROGRESS);
    }

    /**
     * Whether the status is FINISHED.
     */
    public isFinished(): boolean {
        return this.value === String(RaffleStatus.FINISHED);
    }
}
