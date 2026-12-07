# Arquitectura — Natiamigos-Backend

> Este archivo solo puede modificarse bajo solicitud explícita del usuario.

## Visión general
Una única aplicación NestJS (monolito modular) con una base de datos PostgreSQL. Cada *bounded context* vive en `app/src/context/<nombre>` y se comunica con los demás mediante el `CommandBus`/`QueryBus` de CQRS. Una librería interna (`lib/shared`, alias `@shared`) aporta lo transversal.

## Capas de un contexto
| Capa | Contenido | Puede depender de |
|---|---|---|
| `domain` | Entidades, value objects, puertos (interfaces), errores | Solo `@shared/domain` |
| `app` | Casos de uso (`*.app.ts`), `command/` y `query/` con sus handlers | `domain` |
| `infra` | Adaptadores (BD, JWT, guards) y entry points HTTP | `domain`, `app` |

## Contextos actuales
### `auth`
- `POST /auth/login` → `LoginCommand` → devuelve `accessToken` y `refreshToken`.
- `POST /auth/refresh-token` → `RefreshTokenCommand` → nuevo `accessToken`.
- `ApiKeyGuard` (header `x-api-key`) protege rutas internas vía `ValidateApiKeyCommand`.
- Adaptadores: `jwt.repository.ts` (tokens), `api-key.repository.ts`.

### `user`
- `POST /users` (protegido con API key) → `RegisterUserCommand`.
- `GetUserByEmailQuery` usada por `auth`.
- Dominio: `User` con value objects `Email`, `Password` (hash Argon2 + pepper) y `UserStatus`.
- Persistencia PostgreSQL: `infra/adapter/postgres/` (`user.entity.ts`, `user-record.mapper.ts`, `user.repository.ts`).

## `lib/shared`
- `domain`: `Exception`, `SharedErrorMessages`, `CryptoRepository` (puerto) y value objects base (id, string, number, boolean, date, array).
- `infra`: `Argon2Repository`, `NestExceptionFilter`, `RequestContextLogger` (con id de request vía `nestjs-cls`), `HttpSuccessfulResponse`, `MapperRoot`.
- `SharedModule` expone CQRS, CLS y el repositorio de cifrado.

## Flujo de una petición
`Controller` → `CommandBus` → `CommandHandler` → caso de uso (`*.app.ts`) → puerto (`domain/port`) → adaptador (`infra/adapter`) → PostgreSQL. Los errores suben como `Exception` y los formatea `NestExceptionFilter`.

## Configuración
Variables validadas con Joi en `app/src/env.schema.ts`: `APP_*`, `SWAGGER_*`, `POSTGRES_URI`, `POSTGRES_SYNCHRONIZE`, `CRYPTO_PEPPER`, `API_KEY`, `JWT_*`. Plantilla en `app/src/.env.example`.

## Cómo añadir un contexto
1. Crear `context/<nombre>/` con `domain`, `app`, `infra` y `<nombre>.module.ts`.
2. Definir puertos en `domain/port` y sus adaptadores en `infra/adapter`.
3. Exponer casos de uso por Command/Query y un controller con sus `request/response/swagger`.
4. Registrar el módulo en `app.module.ts`.
