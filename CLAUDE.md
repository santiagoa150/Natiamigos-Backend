# CLAUDE.md — Natiamigos-Backend

> **Regla de edición:** este archivo y `ARCHITECTURE.md` solo pueden modificarse bajo solicitud explícita del usuario. No los edites por iniciativa propia, ni siquiera para "mantenerlos al día".

## Propósito
API REST de **Natiamigos**, una aplicación para gestionar *natilleras* (grupos de ahorro colectivo). Hoy cubre autenticación y usuarios; el dominio de natilleras (socios, aportes, préstamos, cuotas) aún no existe. El cliente es `Natiamigos-Frontend` (repositorio independiente que consume esta API por HTTP).

## Stack
NestJS 11 · TypeScript · PostgreSQL (TypeORM + `pg`) · CQRS (`@nestjs/cqrs`) · JWT · Argon2 · Joi · Swagger · Jest · Yarn 1 · Node según `.nvmrc`.

## Comandos
- `yarn install` · `yarn start:dev` · `yarn build` · `yarn lint` · `yarn format` · `yarn test` · `yarn test:e2e`
- `docker compose up -d --wait` levanta PostgreSQL local (usuario/clave/base: `natiamigos`, puerto 5432).
- Variables de entorno: copiar `app/src/.env.example` a `app/src/.env`. El `.env` nunca se commitea.

## Estructura
Monolito modular (un solo proceso y una sola base de datos), monorepo de Nest.
```
app/src/
  main.ts, app.module.ts, env.schema.ts
  context/<contexto>/            # auth, user, ...
    <contexto>.module.ts
    domain/   (entidades, value-object/, port/, error/)
    app/      (casos de uso *.app.ts, command/, query/)
    infra/
      adapter/<tecnologia>/      # postgres, nestjs, ...
      entry-point/http/          # controller, request/, response/, swagger/
lib/shared/src/                  # librería interna, alias @shared/*
test/                            # e2e
```
Detalle en [ARCHITECTURE.md](ARCHITECTURE.md).

## Guidelines
- **Arquitectura hexagonal + CQRS.** `domain` no depende de nada externo; `app` depende solo de `domain`; `infra` implementa los puertos. Los controllers despachan `Command`/`Query` por el bus, no llaman casos de uso directamente.
- **Puertos y adaptadores:** el puerto vive en `domain/port/` con un token `Symbol` (p. ej. `USER_REPOSITORY`); la implementación en `infra/adapter/<tecnologia>/` y se enlaza en el módulo con `provide/useClass`.
- **Value objects** para todo dato de dominio (`@shared/domain/value-object`). Las entidades se crean con `create` (rehidratar) o `register` (nuevo).
- **Persistencia:** el modelo de BD (`*.entity.ts`) es distinto del dominio; un `*-record.mapper.ts` convierte entre ambos. Nunca exponer entidades TypeORM fuera de `infra`.
- **Errores:** lanzar `Exception` (`@shared/domain/error`) con mensajes definidos en `*-error.constant.ts` del contexto. Los fallos de BD se envuelven en `SharedErrorMessages.unexpectedDatabaseError()`.
- **HTTP:** DTOs con `class-validator` en `request/`, respuestas en `response/`, decoradores Swagger en `swagger/` (un `Api<Accion>()` por endpoint).
- **Configuración:** toda variable de entorno nueva se agrega a `env.schema.ts` (Joi) y a `.env.example`.
- **Estilo:** Prettier (4 espacios, comillas simples, 120 columnas, **LF**) y ESLint. JSDoc en clases y métodos públicos. Imports compartidos con `@shared/...`.
- **Esquema de BD = migraciones.** Nunca `synchronize`. Todo cambio de esquema es una migración en `app/src/database/migrations/` (`yarn migration:generate app/src/database/migrations/<Nombre>` tras cambiar las entidades; revisar el SQL generado). Se aplican al arrancar si `POSTGRES_MIGRATIONS_RUN=true`, con `yarn migration:run`, o con la tarea de VS Code `db: up`. Una migración ya aplicada no se edita: los cambios van en una nueva.
- **Datos de referencia en migraciones, no en seeders.** Los datos de los que depende el código (roles, módulos y sus permisos, catálogos) se insertan en migraciones idempotentes (`INSERT ... ON CONFLICT DO NOTHING`) con su `down`. No usar seeders que se ejecuten al arrancar la app (`OnApplicationBootstrap`). Cambiar esos datos (p. ej. dar un módulo a un rol) es otra migración. Los datos de prueba o demo de desarrollo local no van en migraciones.

## Git
- Commits en **Conventional Commits** (`feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `build`, `ci`, `perf`, `style`, `revert`), validados por commitlint en el hook `commit-msg`. Ejemplo: `feat(auth): add logout endpoint`.
- El hook `pre-commit` ejecuta lint-staged (prettier + eslint) sobre los `.ts` en staging. No saltarse los hooks.
- No commitear secretos ni `.env`.
