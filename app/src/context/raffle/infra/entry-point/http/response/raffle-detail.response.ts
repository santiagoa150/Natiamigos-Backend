import { ApiProperty } from '@nestjs/swagger';
import type { RaffleDetail, RaffleDetailParticipant } from '../../../../app/raffle.app';
import { RaffleResponse } from './raffle.response';

/**
 * RaffleParticipantResponse represents a client that takes part in a raffle in the HTTP response body.
 */
export class RaffleParticipantResponse {
    @ApiProperty({ description: 'The identifier of the client.', example: 'c4a7e2b1-...' })
    clientId!: string;

    @ApiProperty({
        description: 'The name of the client; null if it no longer exists.',
        example: 'María Pérez',
        nullable: true,
        type: String,
    })
    name!: string | null;

    @ApiProperty({
        description: 'How many tickets it sells: the tickets per client of the raffle, or one less.',
        example: 6,
    })
    tickets!: number;

    /**
     * Creates a RaffleParticipantResponse from a participant of a raffle.
     * @param participant - The participant to convert.
     */
    public static from(participant: RaffleDetailParticipant): RaffleParticipantResponse {
        const response = new RaffleParticipantResponse();
        response.clientId = participant.clientId;
        response.name = participant.name;
        response.tickets = participant.tickets;
        return response;
    }
}

/**
 * RaffleDetailResponse represents a raffle with its participants in the HTTP response body.
 */
export class RaffleDetailResponse extends RaffleResponse {
    @ApiProperty({
        description: 'The clients that take part in it and the tickets each one sells, ordered by name.',
        type: [RaffleParticipantResponse],
    })
    participants!: RaffleParticipantResponse[];

    /**
     * Creates a RaffleDetailResponse from a raffle and its participants.
     * @param detail - The raffle and its participants.
     */
    public static fromDetail(detail: RaffleDetail): RaffleDetailResponse {
        const response = RaffleResponse.fill(new RaffleDetailResponse(), detail.raffle);
        response.participants = detail.participants.map((participant) => RaffleParticipantResponse.from(participant));
        return response;
    }
}
