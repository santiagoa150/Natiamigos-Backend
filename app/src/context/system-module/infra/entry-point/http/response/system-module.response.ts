import { ApiProperty } from '@nestjs/swagger';
import { SystemModule } from '../../../../domain/system-module';

/**
 * SystemModuleResponse represents a system module in the HTTP response body.
 */
export class SystemModuleResponse {
    @ApiProperty({ description: 'The name of the module, in uppercase English.', example: 'NATILLERA' })
    name!: string;

    @ApiProperty({ description: 'The kebab-case icon key of the module.', example: 'piggy-bank' })
    icon!: string;

    @ApiProperty({ description: 'Whether the module is enabled.', example: true })
    enabled!: boolean;

    @ApiProperty({
        description: 'Whether it is the module the user lands on. Exactly one module of the list is the default.',
        example: true,
    })
    isDefault!: boolean;

    /**
     * Creates a SystemModuleResponse from a SystemModule domain entity.
     * @param module - The domain entity to convert.
     * @param isDefault - Whether it is the module the user lands on.
     */
    public static fromDomain(module: SystemModule, isDefault = false): SystemModuleResponse {
        const response = new SystemModuleResponse();
        response.name = module.name.toString();
        response.icon = module.icon.toString();
        response.enabled = module.enabled.toBoolean();
        response.isDefault = isDefault;
        return response;
    }
}
