import { ApiProperty } from '@nestjs/swagger';

/**
 * FinishRaffleRequest represents the HTTP request body to finish a raffle.
 */
export class FinishRaffleRequest {
    @ApiProperty({
        description:
            'What the raffle earned for the natillera, in Colombian pesos: what its tickets collected minus the ' +
            'prizes, from 0 to what it collects.',
        example: 9000000,
    })
    profit!: number;
}
