import { IQuery } from '@nestjs/cqrs';

/**
 * GetNatillerasQuery requests every natillera, from the most recent year to the oldest.
 */
export class GetNatillerasQuery implements IQuery {}
