import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { Exception } from '@shared/domain/error/exception';
import { Natillera } from '../domain/natillera';
import type { NatilleraTerms } from '../domain/natillera';
import { NatilleraErrorMessages } from '../domain/error/natillera-error.constant';
import { NATILLERA_REPOSITORY } from '../domain/port/natillera.repository';
import type { NatilleraRepository } from '../domain/port/natillera.repository';
import { NatilleraYearValueObject } from '../domain/value-object/natillera-year.value-object';

/**
 * NatilleraApp orchestrates the natillera use cases.
 */
@Injectable()
export class NatilleraApp {
    private readonly _logger = new Logger(NatilleraApp.name);

    /**
     * @param _repository - The repository used to persist and query natilleras.
     */
    constructor(@Inject(NATILLERA_REPOSITORY) private readonly _repository: NatilleraRepository) {}

    /**
     * Creates the natillera of a year, validating its terms through the domain. The year must not have a natillera
     * yet, and an ACTIVE natillera can only be created when no other one is active.
     * @param year - The year of the natillera.
     * @param terms - The rules the natillera is run by.
     * @param status - The status of the natillera; ACTIVE when omitted, FINISHED to record a past year.
     * @returns The newly created natillera.
     */
    public async create(year: number, terms: NatilleraTerms, status?: string): Promise<Natillera> {
        const natillera = Natillera.register(year, terms, status);

        const existing = await this._repository.getByYear(natillera.year);
        if (existing) {
            throw new Exception(NatilleraErrorMessages.yearAlreadyExists(year), HttpStatus.CONFLICT);
        }

        if (natillera.status.isActive()) {
            const active = await this._repository.getActive();
            if (active) {
                throw new Exception(
                    NatilleraErrorMessages.activeAlreadyExists(active.year.toNumber()),
                    HttpStatus.CONFLICT,
                );
            }
        }

        await this._repository.create(natillera);
        this._logger.log(`Natillera of ${year} created with status ${natillera.status.toString()}.`);
        return natillera;
    }

    /**
     * Finishes the natillera of a year.
     * @param year - The year of the natillera.
     * @returns The finished natillera.
     */
    public async finish(year: number): Promise<Natillera> {
        const natillera = await this._repository.getByYear(NatilleraYearValueObject.create(year));
        if (!natillera) {
            throw new Exception(NatilleraErrorMessages.notFound(year), HttpStatus.NOT_FOUND);
        }

        natillera.finish();
        await this._repository.update(natillera);
        this._logger.log(`Natillera of ${year} finished.`);
        return natillera;
    }

    /**
     * Finds every natillera.
     * @returns The natilleras, from the most recent year to the oldest.
     */
    public async getAll(): Promise<Natillera[]> {
        return this._repository.getAll();
    }
}
