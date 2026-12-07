import { HttpStatus } from '@nestjs/common';
import { StringValueObject } from '@shared/domain/value-object/string.value-object';
import { Exception } from '@shared/domain/error/exception';
import { NatilleraErrorMessages } from '../error/natillera-error.constant';

/**
 * NatilleraStatus enumerates the states of a natillera: it is ACTIVE while its year runs and FINISHED once closed.
 */
export enum NatilleraStatus {
    ACTIVE = 'ACTIVE',
    FINISHED = 'FINISHED',
}

/**
 * NatilleraStatusValueObject encapsulates the status of a natillera.
 */
export class NatilleraStatusValueObject extends StringValueObject {
    /**
     * Creates a new instance of NatilleraStatusValueObject with the provided value.
     * @param value - The status to be encapsulated.
     */
    public static create(value: string): NatilleraStatusValueObject {
        NatilleraStatusValueObject.validate(value);
        return new NatilleraStatusValueObject(value);
    }

    /**
     * Creates a new NatilleraStatusValueObject with the ACTIVE status.
     */
    public static createActive(): NatilleraStatusValueObject {
        return new NatilleraStatusValueObject(NatilleraStatus.ACTIVE);
    }

    /**
     * Creates a new NatilleraStatusValueObject with the FINISHED status.
     */
    public static createFinished(): NatilleraStatusValueObject {
        return new NatilleraStatusValueObject(NatilleraStatus.FINISHED);
    }

    /**
     * Validates that the given value is one of the valid natillera statuses.
     * @param value - The status to validate.
     */
    public static validate(value: unknown): void {
        if (!Object.values(NatilleraStatus).includes(value as NatilleraStatus)) {
            throw new Exception(
                NatilleraErrorMessages.invalidStatus(value, Object.values(NatilleraStatus)),
                HttpStatus.BAD_REQUEST,
            );
        }
    }

    /**
     * Whether the status is ACTIVE.
     */
    public isActive(): boolean {
        return this.value === String(NatilleraStatus.ACTIVE);
    }
}
