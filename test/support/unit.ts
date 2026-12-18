import type { ExecutionContext } from '@nestjs/common';
import type { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ConfigService } from '@nestjs/config';
import { Exception } from '@shared/domain/error/exception';

/**
 * Helpers shared by the unit tests (`*.spec.ts`).
 */

/** An object whose given methods are Jest mocks, standing in for a port or a service. */
export type Mocked<T> = { [K in keyof T]: T[K] & jest.Mock };

/**
 * Creates a stand-in for a port (or any object) with the given methods as Jest mocks.
 * @param methods - The methods to mock.
 */
export function mockOf<T>(...methods: (keyof T)[]): Mocked<T> {
    return Object.fromEntries(methods.map((method) => [method, jest.fn()])) as unknown as Mocked<T>;
}

/** A message of a bus (a command or a query), identified by its class. */
type MessageClass = abstract new (...args: never[]) => object;

/**
 * A query or command bus that answers each message class with the given function, and fails for any other message, so a
 * test notices a message it did not expect.
 */
export interface FakeBus {
    readonly execute: jest.Mock<Promise<unknown>, [object]>;
    /** Answers the messages of a class. */
    on<M extends object>(type: new (...args: never[]) => M, answer: (message: M) => unknown): this;
    /** The messages of a class the bus received, in order. */
    sent<M extends object>(type: new (...args: never[]) => M): M[];
}

/**
 * Creates a {@link FakeBus} that stands in for a query bus or, with `fakeBus<CommandBus>()`, for a command bus.
 */
export function fakeBus<B extends QueryBus | CommandBus = QueryBus>(): FakeBus & B {
    const answers = new Map<MessageClass, (message: object) => unknown>();
    const execute = jest.fn((message: object): Promise<unknown> => {
        const answer = answers.get(message.constructor as MessageClass);
        if (!answer) {
            return Promise.reject(new Error(`Unexpected message ${message.constructor.name}`));
        }
        return Promise.resolve().then(() => answer(message));
    });
    const bus: FakeBus = {
        execute,
        on(type, answer) {
            answers.set(type, answer as (message: object) => unknown);
            return bus;
        },
        sent(type) {
            return execute.mock.calls.map(([message]) => message).filter((message) => message instanceof type) as never;
        },
    };
    return bus as FakeBus & B;
}

/**
 * Creates a ConfigService with the given values, as ConfigModule would load them.
 * @param values - The configuration values.
 */
export function configWith(values: Record<string, unknown>): ConfigService {
    return new ConfigService(values);
}

/**
 * Creates the execution context of an HTTP request, as guards receive it.
 * @param request - The request.
 * @param handler - The route handler.
 * @param controller - The controller class.
 */
export function httpContext(
    request: object,
    handler: () => void = () => {},
    controller: object = class {},
): ExecutionContext {
    return {
        switchToHttp: () => ({ getRequest: () => request, getResponse: () => ({}), getNext: () => undefined }),
        getHandler: () => handler,
        getClass: () => controller,
        getType: () => 'http',
    } as unknown as ExecutionContext;
}

/**
 * Runs an operation expected to fail with an {@link Exception} and returns it, failing the test otherwise.
 * @param operation - The operation.
 */
export async function exceptionOf(operation: () => unknown): Promise<Exception> {
    try {
        await operation();
    } catch (error) {
        if (error instanceof Exception) {
            return error;
        }
        throw error;
    }
    throw new Error('The operation did not throw.');
}

/**
 * Runs an operation expected to fail synchronously with an {@link Exception} and returns it.
 * @param operation - The operation.
 */
export function syncExceptionOf(operation: () => unknown): Exception {
    try {
        operation();
    } catch (error) {
        if (error instanceof Exception) {
            return error;
        }
        throw error;
    }
    throw new Error('The operation did not throw.');
}
