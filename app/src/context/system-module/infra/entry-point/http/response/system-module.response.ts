import { ApiProperty } from '@nestjs/swagger';
import { SystemModule } from '../../../../domain/system-module';

/**
 * SystemModuleResponse represents a system module in the HTTP response body.
 */
export class SystemModuleResponse {
    @ApiProperty({ description: 'The name of the module, in uppercase English.', example: 'HOME' })
    name!: string;

    @ApiProperty({ description: 'The kebab-case icon key of the module.', example: 'home' })
    icon!: string;

    @ApiProperty({ description: 'Whether the module is enabled.', example: true })
    enabled!: boolean;

    /**
     * Creates a SystemModuleResponse from a SystemModule domain entity.
     * @param module - The domain entity to convert.
     */
    public static fromDomain(module: SystemModule): SystemModuleResponse {
        const response = new SystemModuleResponse();
        response.name = module.name.toString();
        response.icon = module.icon.toString();
        response.enabled = module.enabled.toBoolean();
        return response;
    }
}
