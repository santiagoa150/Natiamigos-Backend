import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RequestContextLogger } from '@shared/infra/adapter/nestjs/request-context.logger';
import { AppModule } from './app.module';
import { configureApp, isSwaggerEnabled } from './app.setup';

/**
 * Bootstrap function to initialize the application.
 */
async function bootstrap(): Promise<[number, string | null, Logger]> {
    const app = await NestFactory.create(AppModule);
    app.useLogger(new RequestContextLogger());
    // On SIGTERM (docker stop, a redeploy) Nest closes the modules: database connections and the lock pool end cleanly.
    app.enableShutdownHooks();
    configureApp(app);

    const config = app.get(ConfigService);
    const port = config.getOrThrow<number>('APP_PORT');
    await app.listen(port);
    const swaggerPath = isSwaggerEnabled(config) ? config.getOrThrow<string>('SWAGGER_PATH') : null;
    return [port, swaggerPath, app.get(Logger)];
}

void bootstrap().then(([port, swaggerPath, logger]) => {
    logger.log(`App is running on port: ${port}`, 'Bootstrap');
    logger.log(swaggerPath ? `Swagger is available at: ${swaggerPath}` : 'Swagger is disabled', 'Bootstrap');
});
