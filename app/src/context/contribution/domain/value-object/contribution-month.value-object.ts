import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { ContributionErrorMessages } from '../error/contribution-error.constant';

/** A natillera collects contributions every month from January (1) to November (11). */
export const CONTRIBUTION_MONTHS = 11;

/**
 * ContributionMonthValueObject encapsulates the month a contribution is for, from 1 (January) to 11 (November) of the
 * natillera's year: the natillera is settled in December, so no contribution is due then.
 */
export class ContributionMonthValueObject extends NumberValueObject {
    /**
     * Creates a new instance of ContributionMonthValueObject with the provided value.
     * @param value - The month, from 1 (January) to 11 (November).
     * @throws Exception (400) if the month is not valid.
     */
    public static create(value: unknown): ContributionMonthValueObject {
        if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > CONTRIBUTION_MONTHS) {
            throw new Exception(
                ContributionErrorMessages.invalidMonth(value, CONTRIBUTION_MONTHS),
                HttpStatus.BAD_REQUEST,
            );
        }
        return new ContributionMonthValueObject(value as number);
    }
}
