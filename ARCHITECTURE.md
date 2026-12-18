# Arquitectura — Natiamigos-Backend

> Este archivo solo puede modificarse bajo solicitud explícita del usuario.

## Visión general
Una única aplicación NestJS (monolito modular) con una base de datos PostgreSQL. Cada *bounded context* vive en `app/src/context/<nombre>` y se comunica con los demás solo mediante el `CommandBus`/`QueryBus` de CQRS: ningún contexto llama a los casos de uso ni a los repositorios de otro, y no hay claves foráneas entre tablas de contextos distintos (se referencian por identificador). Una librería interna (`lib/shared`, alias `@shared`) aporta lo transversal.

## Capas de un contexto
| Capa | Contenido | Puede depender de |
|---|---|---|
| `domain` | Entidades, value objects, puertos (interfaces), errores | Solo `@shared/domain` |
| `app` | Casos de uso (`*.app.ts`), `command/` y `query/` con sus handlers | `domain` |
| `infra` | Adaptadores (BD, JWT, guards) y entry points HTTP | `domain`, `app` |

## Contextos actuales
Todas las rutas llevan el prefijo `APP_GLOBAL_PREFIX` (`/api`). Las rutas de negocio exigen `JwtAuthGuard` + `SystemModuleAccessGuard` y declaran con `@RequireSystemModule(...)` qué módulos dan acceso (basta uno; en un método reemplaza al de la clase).

### `auth`
- `POST /auth/login` → `LoginCommand`: devuelve el `accessToken` y deja el refresh token en la cookie httpOnly `natiamigos_rt` (con `rememberMe` sobrevive al cierre del navegador). Un usuario `INACTIVE` con la contraseña correcta recibe 403; con credenciales incorrectas siempre es el mismo 401.
- `POST /auth/refresh-token` → `RefreshTokenCommand`: nuevo `accessToken` si el usuario sigue existiendo y está activo.
- `POST /auth/logout`: borra la cookie.
- `JwtAuthGuard` (header `Authorization: Bearer`) y `ApiKeyGuard` (header `x-api-key`) vía `ValidateAccessTokenCommand` / `ValidateApiKeyCommand`. Login con límite de 5 intentos por minuto (`ThrottlerGuard`).

### `user`
- `POST /users` (protegido con API key) → `RegisterUserCommand`.
- `GetUserByEmailQuery` y `GetUserByIdQuery`, usadas por `auth` y `contribution`.
- Dominio: `User` con `Email`, `Password` (hash Argon2 + pepper), `UserStatus` (`ACTIVE`/`INACTIVE`), su rol y, opcionalmente, el cliente al que está vinculado (`client_id`, único).

### `role`
- Roles `ADMIN`, `OWNER` y `CLIENT`. Un rol lista sus módulos en orden y su módulo por defecto; `all_modules` hace que conceda todos los módulos habilitados (ADMIN). `GetRoleByNameQuery`.

### `system-module`
- Módulos: `NATILLERA`, `CLIENTS`, `CONSOLIDATED` y `SAVINGS` (ahorro del propio usuario).
- `GET /modules` → `GetUserSystemModulesQuery`: los módulos del usuario, en orden y con el de por defecto marcado.
- `UserHasSystemModuleQuery` y `SystemModuleAccessGuard` + `@RequireSystemModule`.

### `natillera`
- `GET /natilleras`, `POST /natilleras` (año, condiciones y clientes; `FINISHED` para registrar un año pasado), `POST /natilleras/:year/finish`, `PUT|DELETE /natilleras/active/clients/:clientId` (módulo `NATILLERA`).
- Una sola natillera activa (índice único parcial) y una por año. Los cambios de clientes bloquean la fila de la natillera, así que la capacidad se respeta con peticiones simultáneas.
- Expone a otros contextos `GetNatilleraSummaryQuery`, `GetActiveNatilleraSummaryQuery`, `GetNatilleraClientIdsQuery`, `EnsureActiveNatilleraAcceptsClientQuery` y `EnsureNatilleraAcceptsContributionQuery`.

### `client`
- `GET /clients` (paginado, con búsqueda y filtro por natillera), `POST /clients` (opcionalmente se une a la natillera activa), `PUT /clients/:id` (módulos `CLIENTS` o `NATILLERA`); `GET /clients/:id` también con `CONSOLIDATED`.
- Expone `GetClientQuery`, `GetClientsByIdsQuery` y `GetExistingClientIdsQuery`.

### `contribution`
- Abonos: uno por cliente, natillera y mes (enero a noviembre).
- `GET /natilleras/:natilleraId/contributions` (consolidado), `PUT|DELETE /natilleras/:natilleraId/contributions/:clientId/:month` (módulo `CONSOLIDATED`).
- `GET /natilleras/:natilleraId/contributions/:clientId`: estado de cuenta de un cliente (`CONSOLIDATED` o `CLIENTS`).
- `GET /me/contributions` (módulo `SAVINGS`): estado de cuenta del cliente vinculado al usuario en la natillera activa. Los 404 llevan `code`: `USER_WITHOUT_CLIENT`, `NO_ACTIVE_NATILLERA` o `CLIENT_NOT_IN_NATILLERA`.
- `ClientHasContributionsQuery`, usada por `natillera` para no quitar a un cliente con abonos (409 `CLIENT_HAS_CONTRIBUTIONS`).

### `health`
- `GET /health`, público (sin token ni API key): `200 { status: 'ok', database: 'up' }` si la API llega a PostgreSQL (`SELECT 1` con un límite de 3 s) y `503` si no. Lo usa el `HEALTHCHECK` de la imagen Docker y sirve para el orquestador o el balanceador.

### Reglas entre contextos
Quitar a un cliente de la natillera (`natillera`) y registrar un abono suyo (`contribution`) no pueden intercalarse: si no, se podría registrar un abono de un cliente que se está quitando y quedaría fuera de la natillera. Las dos operaciones hacen su comprobación y su escritura dentro de `LockRepository.runExclusive(natilleraClientLockKey(natilleraId, clientId), ...)`: un advisory lock de PostgreSQL por natillera y cliente, tomado en un pool de conexiones propio (`PostgresLockRepository`, 5 conexiones) para que las esperas no agoten el pool de TypeORM. Si el lock no se libera en 10 s la petición recibe 409. Otros clientes no esperan.

## `lib/shared`
- `domain`: `Exception(message, status, privateError?, code?)`, `SharedErrorMessages`, `CryptoRepository` y `LockRepository` (puertos), paginación y value objects base (id, string, number, boolean, date, array).
- `infra`: `Argon2Repository`, `PostgresLockRepository`, `NestExceptionFilter` (respuesta `{ success, timestamp, message, statusCode, code? }`), `RequestContextLogger` (id de request vía `nestjs-cls`, devuelto en el header `x-request-id`), `NumericTransformer`, `HttpSuccessfulResponse`, `MapperRoot`.
- `SharedModule` expone CQRS, CLS, el repositorio de cifrado y el de locks.

## Flujo de una petición
`configureApp` (`app/src/app.setup.ts`, compartido por `main.ts` y los e2e) monta las cabeceras de seguridad de `helmet` (CSP, HSTS, `nosniff`, `X-Frame-Options`, sin `X-Powered-By`; sin `upgrade-insecure-requests`, para que Swagger funcione por HTTP en local), cookies, CORS, el prefijo global, `NestExceptionFilter`, `ValidationPipe` y, solo con `SWAGGER_ENABLED=true`, Swagger. `main.ts` activa `enableShutdownHooks()`: al recibir `SIGTERM` (p. ej. `docker stop`) Nest cierra los módulos, incluidas las conexiones a PostgreSQL, antes de salir. Después: `Controller` → `CommandBus`/`QueryBus` → handler → caso de uso (`*.app.ts`) → puerto (`domain/port`) → adaptador (`infra/adapter`) → PostgreSQL. Lo que se necesita de otro contexto se pide por el bus. Los errores suben como `Exception` y los formatea `NestExceptionFilter`.

## Base de datos
El esquema y los datos de referencia (módulos, roles y sus módulos) están en migraciones (`app/src/database/migrations`), nunca `synchronize`. Hoy hay una sola, `InitialSchema` (ver la política en [CLAUDE.md](CLAUDE.md)).

## Configuración
Variables validadas con Joi en `app/src/env.schema.ts` (obligatorias): `APP_PORT`, `APP_GLOBAL_PREFIX`, `CORS_ORIGIN`, `SWAGGER_TITLE`, `SWAGGER_PATH`, `POSTGRES_URI`, `POSTGRES_MIGRATIONS_RUN`, `CRYPTO_PEPPER`, `API_KEY`, `JWT_*` y `AUTH_COOKIE_SECURE`. La única opcional es `SWAGGER_ENABLED` (por defecto `false`): sin ella la documentación no se publica. En local se leen de `app/src/.env` (plantilla en `app/src/.env.example`); en la imagen Docker, del entorno.

## Pruebas
- **Unitarias** (`yarn test`, `yarn test:cov`; config `jest.config.cjs`): un `*.spec.ts` junto a cada archivo, sin base de datos. Los puertos se simulan con `mockOf`, los buses con `fakeBus` (responde por clase de query/command y falla ante mensajes inesperados) y los objetos de dominio salen de los builders de `test/support`. ts-jest compila con `tsconfig.spec.json` (con chequeo de tipos). La cobertura mínima es 90% en sentencias, ramas, funciones y líneas; quedan fuera módulos, entidades, migraciones, `main.ts` y el data source del CLI.
- **E2E** (`yarn test:e2e`; config `test/e2e/jest-e2e.config.cjs`): `globalSetup` crea la base `natiamigos_e2e` (o `E2E_POSTGRES_URI`, cuyo nombre debe contener `e2e`) y le aplica las migraciones con el CLI de TypeORM; `globalTeardown` la borra (`E2E_KEEP_DATABASE=true` la conserva). Cada archivo arranca el `AppModule` completo con `E2eApp`, configurado igual que `main.ts`, y vacía las tablas de datos entre pruebas. Los usuarios de prueba se crean por `POST /users` y reciben su token sin hacer login, para no chocar con el límite de 5 logins por minuto. Corren en serie (`--runInBand`).
- Las pruebas y su configuración no entran en la imagen Docker (`.dockerignore`) ni en el build (`tsconfig.app.json`).

## Cómo añadir un contexto
1. Crear `context/<nombre>/` con `domain`, `app`, `infra` y `<nombre>.module.ts`.
2. Definir puertos en `domain/port` y sus adaptadores en `infra/adapter`.
3. Exponer casos de uso por Command/Query y un controller con sus `request/response/swagger`, protegido con `@RequireSystemModule` si es de negocio.
4. Registrar el módulo en `app.module.ts`.
5. Escribir las pruebas unitarias de cada capa y los e2e de sus endpoints.
