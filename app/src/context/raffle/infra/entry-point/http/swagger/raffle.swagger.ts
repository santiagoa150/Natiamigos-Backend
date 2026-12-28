import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBody,
    ApiConflictResponse,
    ApiCreatedResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
} from '@nestjs/swagger';
import { RaffleErrorCodes, RaffleErrorMessages } from '../../../../domain/error/raffle-error.constant';
import { MAX_TICKET_BOOKS, MAX_TICKET_PRICE } from '../../../../domain/value-object/raffle-amounts.value-object';
import { FinishRaffleRequest } from '../request/finish-raffle.request';
import { StartRaffleRequest } from '../request/start-raffle.request';
import { RaffleDetailResponse } from '../response/raffle-detail.response';
import { RaffleResponse } from '../response/raffle.response';
import { ApiRaffleAccess, errorExample, errorSchema } from './raffle-access.swagger';

/**
 * ApiGetRaffles bundles all the Swagger decorators for the endpoint that lists the raffles of a natillera.
 */
export function ApiGetRaffles(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Lists the raffles of a natillera, from the latest to start to the earliest. Requires the RAFFLES ' +
                'module.',
        }),
        ApiRaffleAccess(),
        ApiOkResponse({ description: 'The raffles of the natillera.', type: RaffleResponse, isArray: true }),
        ApiNotFoundResponse({
            description: 'The natillera does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, RaffleErrorMessages.natilleraNotFound('b3d9f1e2-...')),
        }),
    );
}

/** The path parameter with the identifier of the raffle. */
const RAFFLE_ID_PARAM = ApiParam({
    name: 'raffleId',
    description: 'The identifier of the raffle.',
    example: 'e7f1c3a9-...',
});

/** The response when the raffle does not exist in the natillera. */
const RAFFLE_NOT_FOUND = ApiNotFoundResponse({
    description: 'The raffle does not exist in the natillera.',
    schema: errorSchema(HttpStatus.NOT_FOUND, RaffleErrorMessages.notFound('e7f1c3a9-...')),
});

/**
 * ApiGetRaffle bundles all the Swagger decorators for the endpoint that finds a raffle of a natillera.
 */
export function ApiGetRaffle(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Finds a raffle of a natillera with the clients that take part in it and the tickets each one sells, ' +
                'ordered by name. Requires the RAFFLES module.',
        }),
        ApiRaffleAccess(),
        RAFFLE_ID_PARAM,
        ApiOkResponse({ description: 'The raffle and its participants.', type: RaffleDetailResponse }),
        RAFFLE_NOT_FOUND,
    );
}

/**
 * ApiStartRaffle bundles all the Swagger decorators for the start raffle endpoint.
 */
export function ApiStartRaffle(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Starts a raffle in an active natillera, SELECTING_NUMBERS until someone closes the selection. The ' +
                'ticket books and the price not given are copied from the natillera. Its tickets are split among ' +
                'the clients the natillera has now; when they do not split evenly, the request chooses the clients ' +
                'that sell one less. Only one raffle can be open (selecting numbers or in progress) at a time. ' +
                'Requires the RAFFLES module.',
        }),
        ApiRaffleAccess(),
        ApiBody({ type: StartRaffleRequest }),
        ApiCreatedResponse({ description: 'The raffle was started.', type: RaffleResponse }),
        ApiBadRequestResponse({
            description:
                'The dates, the ticket books or the price are not valid, or the tickets cannot be split among the ' +
                'clients as given.',
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.BAD_REQUEST),
                    examples: {
                        invalidDate: errorExample(
                            'Date not valid',
                            HttpStatus.BAD_REQUEST,
                            RaffleErrorMessages.invalidDate('draw date', '2026-02-30'),
                        ),
                        drawBeforeStart: errorExample(
                            'Drawn before it starts',
                            HttpStatus.BAD_REQUEST,
                            RaffleErrorMessages.drawBeforeStart('2026-03-01', '2026-02-28'),
                        ),
                        invalidTicketBooks: errorExample(
                            'Ticket books not valid',
                            HttpStatus.BAD_REQUEST,
                            RaffleErrorMessages.invalidTicketBooks(0, MAX_TICKET_BOOKS),
                        ),
                        invalidTicketPrice: errorExample(
                            'Price not valid',
                            HttpStatus.BAD_REQUEST,
                            RaffleErrorMessages.invalidTicketPrice(0, MAX_TICKET_PRICE),
                        ),
                        tooManyClients: errorExample(
                            'More clients than tickets',
                            HttpStatus.BAD_REQUEST,
                            RaffleErrorMessages.tooManyClients(150, 100),
                        ),
                        wrongShortClients: errorExample(
                            'Not as many clients with one less as needed',
                            HttpStatus.BAD_REQUEST,
                            RaffleErrorMessages.wrongShortClients(2, 1, 41),
                        ),
                        shortClientNotInNatillera: errorExample(
                            'Client with one less not in the natillera',
                            HttpStatus.BAD_REQUEST,
                            RaffleErrorMessages.shortClientNotInNatillera('c4a7e2b1-...'),
                        ),
                    },
                },
            },
        }),
        ApiNotFoundResponse({
            description: 'The natillera does not exist.',
            schema: errorSchema(HttpStatus.NOT_FOUND, RaffleErrorMessages.natilleraNotFound('b3d9f1e2-...')),
        }),
        ApiConflictResponse({
            description:
                `The natillera is finished (code ${RaffleErrorCodes.natilleraFinished}) or another raffle is open ` +
                `(code ${RaffleErrorCodes.raffleInProgress}).`,
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        natilleraFinished: errorExample(
                            'Natillera finished',
                            HttpStatus.CONFLICT,
                            RaffleErrorMessages.natilleraFinished(2025),
                            RaffleErrorCodes.natilleraFinished,
                        ),
                        raffleInProgress: errorExample(
                            'Another raffle open',
                            HttpStatus.CONFLICT,
                            RaffleErrorMessages.raffleInProgress(),
                            RaffleErrorCodes.raffleInProgress,
                        ),
                    },
                },
            },
        }),
    );
}

/**
 * ApiCloseRaffleSelection bundles all the Swagger decorators for the endpoint that closes the selection of numbers of
 * a raffle.
 */
export function ApiCloseRaffleSelection(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Closes the selection of numbers of a raffle: it goes from SELECTING_NUMBERS to IN_PROGRESS, recording ' +
                'when, and by whom, it was closed. Every number of every ticket book must be assigned to a client first. ' +
                'Requires the RAFFLES module.',
        }),
        ApiRaffleAccess(),
        RAFFLE_ID_PARAM,
        ApiOkResponse({ description: 'The selection was closed: the raffle is in progress.', type: RaffleResponse }),
        RAFFLE_NOT_FOUND,
        ApiConflictResponse({
            description:
                `Some numbers are not assigned to a client yet (code ${RaffleErrorCodes.numbersPending}), the ` +
                `selection is already closed (code ${RaffleErrorCodes.selectionClosed}) or the raffle is finished ` +
                `(code ${RaffleErrorCodes.raffleFinished}).`,
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        numbersPending: errorExample(
                            'Numbers not assigned yet',
                            HttpStatus.CONFLICT,
                            RaffleErrorMessages.numbersPending('e7f1c3a9-...', 880, 900),
                            RaffleErrorCodes.numbersPending,
                        ),
                        selectionClosed: errorExample(
                            'Selection already closed',
                            HttpStatus.CONFLICT,
                            RaffleErrorMessages.selectionClosed('e7f1c3a9-...'),
                            RaffleErrorCodes.selectionClosed,
                        ),
                        raffleFinished: errorExample(
                            'Already finished',
                            HttpStatus.CONFLICT,
                            RaffleErrorMessages.alreadyFinished('e7f1c3a9-...'),
                            RaffleErrorCodes.raffleFinished,
                        ),
                    },
                },
            },
        }),
    );
}

/**
 * ApiFinishRaffle bundles all the Swagger decorators for the finish raffle endpoint.
 */
export function ApiFinishRaffle(): MethodDecorator {
    return applyDecorators(
        ApiOperation({
            summary:
                'Finishes a raffle in progress, recording what it earned and when, and by whom, it was finished. ' +
                'Requires the RAFFLES module.',
        }),
        ApiRaffleAccess(),
        RAFFLE_ID_PARAM,
        ApiBody({ type: FinishRaffleRequest }),
        ApiOkResponse({ description: 'The raffle was finished.', type: RaffleResponse }),
        ApiBadRequestResponse({
            description: 'The profit is not valid.',
            schema: errorSchema(HttpStatus.BAD_REQUEST, RaffleErrorMessages.invalidProfit(-1, 18_000_000)),
        }),
        RAFFLE_NOT_FOUND,
        ApiConflictResponse({
            description:
                `The raffle still selects numbers (code ${RaffleErrorCodes.raffleSelectingNumbers}) or is already ` +
                `finished (code ${RaffleErrorCodes.raffleFinished}).`,
            content: {
                'application/json': {
                    schema: errorSchema(HttpStatus.CONFLICT),
                    examples: {
                        raffleSelectingNumbers: errorExample(
                            'Still selecting numbers',
                            HttpStatus.CONFLICT,
                            RaffleErrorMessages.stillSelectingNumbers('e7f1c3a9-...'),
                            RaffleErrorCodes.raffleSelectingNumbers,
                        ),
                        raffleFinished: errorExample(
                            'Already finished',
                            HttpStatus.CONFLICT,
                            RaffleErrorMessages.alreadyFinished('e7f1c3a9-...'),
                            RaffleErrorCodes.raffleFinished,
                        ),
                    },
                },
            },
        }),
    );
}
