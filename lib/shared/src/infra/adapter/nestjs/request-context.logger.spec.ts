import { ConsoleLogger } from '@nestjs/common';
import { CLS_ID, ClsServiceManager } from 'nestjs-cls';
import { RequestContextLogger } from './request-context.logger';

const METHODS = ['log', 'error', 'warn', 'debug', 'verbose', 'fatal'] as const;

describe('RequestContextLogger', () => {
    const logger = new RequestContextLogger();
    const cls = ClsServiceManager.getClsService();

    beforeEach(() => {
        for (const method of METHODS) {
            jest.spyOn(ConsoleLogger.prototype, method).mockImplementation();
        }
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each(METHODS)('%s adds the request id to the context', (method) => {
        cls.run(() => {
            cls.set(CLS_ID, 'request-1');
            logger[method]('message', 'Context');
        });

        expect(ConsoleLogger.prototype[method]).toHaveBeenCalledWith('message', 'Context | request-1');
    });

    it('adds the request id when there is no context', () => {
        cls.run(() => {
            cls.set(CLS_ID, 'request-2');
            logger.log('message', { data: 1 });
        });

        expect(ConsoleLogger.prototype.log).toHaveBeenCalledWith('message', { data: 1 }, 'request-2');
    });

    it('logs as it is outside a request', () => {
        logger.warn('message', 'Context');

        expect(ConsoleLogger.prototype.warn).toHaveBeenCalledWith('message', 'Context');
    });
});
