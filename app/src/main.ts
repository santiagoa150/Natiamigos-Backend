import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RequestContextLogger } from '@shared/infra/adapter/nestjs/request-context.logger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

/**
 * Bootstrap function to initialize the application.
 */
async function bootstrap(): Promise<[number, string, Logger]> {
    const app = await NestFactory.create(AppModule);
    app.useLogger(new RequestContextLogger());
    configureApp(app);

    const config = app.get(ConfigService);
    const port = config.getOrThrow<number>('APP_PORT');
    await app.listen(port);
    return [port, config.getOrThrow<string>('SWAGGER_PATH'), app.get(Logger)];
}

void bootstrap().then(([port, swaggerPath, logger]) => {
    logger.log(`App is running on port: ${port}`, 'Bootstrap');
    logger.log(`Swagger is available at: ${swaggerPath}`, 'Bootstrap');
});
