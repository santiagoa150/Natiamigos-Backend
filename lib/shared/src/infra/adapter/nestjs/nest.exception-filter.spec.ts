import { BadRequestException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { Exception } from '../../../domain/error/exception';
import { NestExceptionFilter } from './nest.exception-filter';

function httpHost(): { host: ArgumentsHost; status: jest.Mock; json: jest.Mock } {
    const json = jest.fn();
    const status = jest.fn(() => ({ json }));
    const host = {
        getType: () => 'http',
        switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;
    return { host, status, json };
}

describe('NestExceptionFilter', () => {
    const filter = new NestExceptionFilter();

    beforeEach(() => {
        jest.spyOn(Logger.prototype, 'error').mockImplementation();
        jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('answers an Exception with its message, status and code', () => {
        const { host, status, json } = httpHost();

        filter.catch(new Exception('Not allowed.', HttpStatus.CONFLICT, new Error('private'), 'SOME_CODE'), host);

        expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({
                success: false,
                message: 'Not allowed.',
                statusCode: HttpStatus.CONFLICT,
                code: 'SOME_CODE',
                timestamp: expect.any(String) as string,
            }),
        );
    });

    it('logs the private error of an Exception without sending it', () => {
        const { host, json } = httpHost();

        filter.catch(new Exception('Failed.', HttpStatus.INTERNAL_SERVER_ERROR, { detail: 'secret' }), host);

        expect(Logger.prototype.error).toHaveBeenCalledWith('{"detail":"secret"}');
        expect(JSON.stringify(json.mock.calls)).not.toContain('secret');
    });

    it('leaves out the code of an Exception that has none', () => {
        const { host, json } = httpHost();

        filter.catch(new Exception('Missing.', HttpStatus.NOT_FOUND), host);

        expect(json).toHaveBeenCalledWith(expect.not.objectContaining({ code: expect.anything() as unknown }));
    });

    it('joins the validation messages of an HttpException', () => {
        const { host, status, json } = httpHost();

        filter.catch(new BadRequestException(['name is required', 'phone is invalid']), host);

        expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
        expect(json).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'name is required, phone is invalid', statusCode: 400 }),
        );
    });

    it('answers any other error with a 500', () => {
        const { host, status, json } = httpHost();

        filter.catch(new Error('Boom'), host);

        expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
        expect(json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Boom', statusCode: 500 }));
    });

    it('only answers HTTP requests', () => {
        const host = { getType: () => 'rpc' } as unknown as ArgumentsHost;

        filter.catch(new Error('Boom'), host);

        expect(Logger.prototype.warn).toHaveBeenCalled();
    });

    describe('getMessageFromException', () => {
        it.each<[string, unknown, string]>([
            ['a string', 'plain', 'plain'],
            ['a response with a message', { response: { message: 'from response' } }, 'from response'],
            ['a response with messages', { response: { message: ['a', 'b'] } }, 'a, b'],
            ['a response without a message', { response: 'raw response' }, 'raw response'],
            ['a response that is a list', { response: ['x', 'y'] }, 'x, y'],
            ['an error', new Error('error message'), 'error message'],
            ['an object with messages', { message: ['m1', 'm2'] }, 'm1, m2'],
            ['a list', ['l1', 'l2'], 'l1, l2'],
            ['another object', { other: 1 }, '{"other":1}'],
            ['null', null, 'null'],
            ['a number', 42, '42'],
        ])('reads %s', (_case, exception, message) => {
            expect(NestExceptionFilter.getMessageFromException(exception)).toBe(message);
        });

        it('gives an empty message for what cannot be serialized', () => {
            const circular: Record<string, unknown> = {};
            circular.self = circular;

            expect(NestExceptionFilter.getMessageFromException(circular)).toBe('');
        });
    });
});
