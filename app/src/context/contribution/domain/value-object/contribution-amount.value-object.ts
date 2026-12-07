import { HttpStatus } from '@nestjs/common';
import { NumberValueObject } from '@shared/domain/value-object/number.value-object';
import { Exception } from '@shared/domain/error/exception';
import { ContributionErrorMessages } from '../error/contribution-error.constant';

/** The largest amount PostgreSQL's integer column holds. */
export const MAX_CONTRIBUTION_AMOUNT = 2_147_483_647;

/**
 * ContributionAmountValueObject encapsulates how many Colombian pesos (COP) a client contributed in a month. Pesos have
 * no cents, so it is a whole number; a month without contribution has no amount at all, so it is never 0.
 */
export class ContributionAmountValueObject extends NumberValueObject {
    /**
     * Creates a new instance of ContributionAmountValueObject with the provided value.
     * @param value - The amount, in pesos.
     * @throws Exception (400) if the amount is not valid.
     */
    public static create(value: unknown): ContributionAmountValueObject {
        if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > MAX_CONTRIBUTION_AMOUNT) {
            throw new Exception(
                ContributionErrorMessages.invalidAmount(value, MAX_CONTRIBUTION_AMOUNT),
                HttpStatus.BAD_REQUEST,
            );
        }
        return new ContributionAmountValueObject(value as number);
    }
}
