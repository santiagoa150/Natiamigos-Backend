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

## `lib/shared`
- `domain`: `Exception(message, status, privateError?, code?)`, `SharedErrorMessages`, `CryptoRepository` (puerto), paginación y value objects base (id, string, number, boolean, date, array).
- `infra`: `Argon2Repository`, `NestExceptionFilter` (respuesta `{ success, timestamp, message, statusCode, code? }`), `RequestContextLogger` (id de request vía `nestjs-cls`, devuelto en el header `x-request-id`), `NumericTransformer`, `HttpSuccessfulResponse`, `MapperRoot`.
- `SharedModule` expone CQRS, CLS y el repositorio de cifrado.

## Flujo de una petición
`Controller` → `CommandBus`/`QueryBus` → handler → caso de uso (`*.app.ts`) → puerto (`domain/port`) → adaptador (`infra/adapter`) → PostgreSQL. Lo que se necesita de otro contexto se pide por el bus. Los errores suben como `Exception` y los formatea `NestExceptionFilter`.

## Base de datos
El esquema y los datos de referencia (módulos, roles y sus módulos) están en migraciones (`app/src/database/migrations`), nunca `synchronize`. Hoy hay una sola, `InitialSchema` (ver la política en [CLAUDE.md](CLAUDE.md)).

## Configuración
Variables validadas con Joi en `app/src/env.schema.ts` (todas obligatorias): `APP_PORT`, `APP_GLOBAL_PREFIX`, `CORS_ORIGIN`, `SWAGGER_TITLE`, `SWAGGER_PATH`, `POSTGRES_URI`, `POSTGRES_MIGRATIONS_RUN`, `CRYPTO_PEPPER`, `API_KEY`, `JWT_*` y `AUTH_COOKIE_SECURE`. En local se leen de `app/src/.env` (plantilla en `app/src/.env.example`); en la imagen Docker, del entorno.

## Cómo añadir un contexto
1. Crear `context/<nombre>/` con `domain`, `app`, `infra` y `<nombre>.module.ts`.
2. Definir puertos en `domain/port` y sus adaptadores en `infra/adapter`.
3. Exponer casos de uso por Command/Query y un controller con sus `request/response/swagger`, protegido con `@RequireSystemModule` si es de negocio.
4. Registrar el módulo en `app.module.ts`.
