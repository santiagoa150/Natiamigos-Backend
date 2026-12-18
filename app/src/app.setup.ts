import { ValidationPipe } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { NestExceptionFilter } from '@shared/infra/adapter/nestjs/nest.exception-filter';

/**
 * Configures an application the way every instance of the API runs: cookies, CORS, the global prefix, the exception
 * filter, request validation and the Swagger documentation. Shared by `main.ts` and the e2e tests, so the tests exercise
 * the same HTTP pipeline as production.
 * @param app - The application to configure, before it starts listening.
 */
export function configureApp(app: INestApplication): void {
    const config = app.get(ConfigService);

    app.use(cookieParser());
    app.enableCors({
        origin: config
            .getOrThrow<string>('CORS_ORIGIN')
            .split(',')
            .map((origin) => origin.trim()),
        credentials: true,
    });
    app.setGlobalPrefix(config.getOrThrow<string>('APP_GLOBAL_PREFIX'));
    app.useGlobalFilters(new NestExceptionFilter());
    app.useGlobalPipes(new ValidationPipe({ transform: true }));

    const swaggerConfig = new DocumentBuilder().setTitle(config.getOrThrow<string>('SWAGGER_TITLE')).addBearerAuth();
    const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig.build());
    SwaggerModule.setup(config.getOrThrow<string>('SWAGGER_PATH'), app, swaggerDocument);
}
