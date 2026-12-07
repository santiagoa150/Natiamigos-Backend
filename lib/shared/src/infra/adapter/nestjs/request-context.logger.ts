import { ConsoleLogger } from '@nestjs/common';
import { ClsServiceManager } from 'nestjs-cls';

/**
 * RequestContextLogger extends the default ConsoleLogger to append the current request id
 * (propagated through nestjs-cls) to every log line, when one is available.
 *
 * Since every `new Logger(...)` instance in the app delegates to the logger installed through
 * `app.useLogger()`, wiring this class there is enough to enrich all existing log call sites
 * without having to touch them individually.
 */
export class RequestContextLogger extends ConsoleLogger {
    /**
     * Appends the current request id, when available, to the log context.
     * @param optionalParams - The optional parameters passed to a logger method call.
     */
    private static _withRequestId(optionalParams: unknown[]): unknown[] {
        const cls = ClsServiceManager.getClsService();
        const requestId = cls.isActive() ? cls.getId() : undefined;
        if (!requestId) return optionalParams;

        const context = optionalParams[optionalParams.length - 1];
        if (typeof context === 'string') {
            return [...optionalParams.slice(0, -1), `${context} | ${requestId}`];
        }
        return [...optionalParams, requestId];
    }

    public override log(message: unknown, ...optionalParams: unknown[]): void {
        super.log(message, ...RequestContextLogger._withRequestId(optionalParams));
    }

    public override error(message: unknown, ...optionalParams: unknown[]): void {
        super.error(message, ...RequestContextLogger._withRequestId(optionalParams));
    }

    public override warn(message: unknown, ...optionalParams: unknown[]): void {
        super.warn(message, ...RequestContextLogger._withRequestId(optionalParams));
    }

    public override debug(message: unknown, ...optionalParams: unknown[]): void {
        super.debug(message, ...RequestContextLogger._withRequestId(optionalParams));
    }

    public override verbose(message: unknown, ...optionalParams: unknown[]): void {
        super.verbose(message, ...RequestContextLogger._withRequestId(optionalParams));
    }

    public override fatal(message: unknown, ...optionalParams: unknown[]): void {
        super.fatal(message, ...RequestContextLogger._withRequestId(optionalParams));
    }
}
