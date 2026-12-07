import { IQuery } from '@nestjs/cqrs';

/**
 * GetEnabledSystemModulesQuery requests every enabled system module.
 */
export class GetEnabledSystemModulesQuery implements IQuery {}
