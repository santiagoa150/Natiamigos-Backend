import { IQuery } from '@nestjs/cqrs';

/**
 * GetHealthQuery asks for the health of the API.
 */
export class GetHealthQuery implements IQuery {}
