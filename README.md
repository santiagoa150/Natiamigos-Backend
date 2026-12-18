# Natiamigos — Backend

API REST de **Natiamigos**, una aplicación para gestionar _natilleras_ (grupos de ahorro colectivo): natilleras por año, sus clientes, los abonos mensuales de cada uno y el estado de cuenta de cada cliente. La consume [Natiamigos-Frontend](../Natiamigos-Frontend), un repositorio aparte.

NestJS 12 · TypeScript 6 · PostgreSQL (TypeORM) · CQRS · JWT · Swagger.

## Requisitos

- Node según [`.nvmrc`](.nvmrc) (24.x) y Yarn 1.
- Docker, para la base de datos local.

## Puesta en marcha

```bash
yarn install
cp app/src/.env.example app/src/.env   # y cambia los secretos
docker compose up -d --wait            # PostgreSQL en localhost:5432
yarn start:dev                         # http://localhost:4000/api
```

Las migraciones se aplican solas al arrancar (`POSTGRES_MIGRATIONS_RUN=true`). Con `SWAGGER_ENABLED=true` (así viene en `.env.example`) la documentación Swagger queda en `http://localhost:4000/doc`; sin esa variable no se publica. `GET /api/health` dice si la API está arriba y llega a la base de datos.

Los usuarios se crean con `POST /api/users` y el header `x-api-key` (el `API_KEY` del `.env`); no hay registro público.

## Comandos

| Comando | Qué hace |
|---|---|
| `yarn start:dev` | Arranca la API y la recompila al cambiar el código. Tras editar el `.env`, reiníciala. |
| `yarn build` / `yarn start:prod` | Compila a `dist/` y arranca lo compilado. |
| `yarn lint` / `yarn format` | ESLint y Prettier. |
| `yarn test` / `yarn test:cov` | Pruebas unitarias; con cobertura (mínimo 90%, el informe queda en `coverage/`). |
| `yarn test:e2e` | Pruebas de la API completa por HTTP. Necesita el PostgreSQL de `docker compose`: crea la base `natiamigos_e2e`, la usa y la borra (no toca `natiamigos`). |
| `yarn migration:show` / `yarn migration:run` | Estado y ejecución de las migraciones. |

## Imagen Docker

```bash
docker build -t natiamigos-backend .
docker run --env-file <archivo> -p 4000:4000 natiamigos-backend
```

La imagen no lleva ningún `.env`: toda la configuración entra por variables de entorno (ver [`app/src/.env.example`](app/src/.env.example)). En cualquier entorno que no sea local, `AUTH_COOKIE_SECURE` debe ser `true` y `SWAGGER_ENABLED` se deja sin poner, salvo que se quiera publicar la documentación.

La imagen trae un `HEALTHCHECK` que consulta `/health` cada 30 s: Docker marca el contenedor `unhealthy` si la API no responde o no llega a PostgreSQL. `docker stop` la detiene de forma ordenada (cierra las conexiones antes de salir).

## Más información

- [ARCHITECTURE.md](ARCHITECTURE.md): contextos, capas y flujo de una petición.
- [CLAUDE.md](CLAUDE.md): convenciones del repositorio.
