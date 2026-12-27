# CLAUDE.md — Natiamigos-Backend

> **Regla de edición:** este archivo y `ARCHITECTURE.md` solo pueden modificarse bajo solicitud explícita del usuario. No los edites por iniciativa propia, ni siquiera para "mantenerlos al día".

## Propósito
API REST de **Natiamigos**, una aplicación para gestionar *natilleras* (grupos de ahorro colectivo). Hoy cubre autenticación con sesiones revocables, usuarios, roles y módulos, natilleras por año, clientes, abonos mensuales con auditoría (consolidado) y el estado de cuenta de cada cliente; préstamos y multas aún no existen. El cliente es `Natiamigos-Frontend` (repositorio independiente que consume esta API por HTTP).

## Stack
NestJS 12 (la app sigue en CommonJS) · TypeScript 6 · PostgreSQL (TypeORM + `pg`) · CQRS (`@nestjs/cqrs`) · JWT · Argon2 · Joi · Swagger · Jest + ts-jest + supertest · Yarn 1 · Node según `.nvmrc`.

## Comandos
- `yarn install` · `yarn start:dev` · `yarn build` · `yarn lint` · `yarn format`
- `yarn test` (unitarias; `yarn test <ruta>` filtra) · `yarn test:cov` (unitarias con cobertura; falla por debajo del 90%) · `yarn test:e2e` (API completa por HTTP; necesita el PostgreSQL de Docker, crea la base `natiamigos_e2e`, la migra y la borra al terminar; nunca toca la base `natiamigos`).
- `docker compose up -d --wait` levanta PostgreSQL local (usuario/clave/base: `natiamigos`, puerto 5432).
- Variables de entorno: copiar `app/src/.env.example` a `app/src/.env`. El `.env` nunca se commitea ni entra en la imagen Docker (`.dockerignore`); fuera de local la configuración llega por variables de entorno.
- `docker build -t natiamigos-backend .` construye la imagen de producción (ver [Dockerfile](Dockerfile)).

## Estructura
Monolito modular (un solo proceso y una sola base de datos), monorepo de Nest.
```
app/src/
  main.ts, app.module.ts, app.setup.ts, env.schema.ts
  context/<contexto>/            # auth, user, role, system-module, natillera, client, contribution, health
    <contexto>.module.ts
    domain/   (entidades, value-object/, port/, error/)
    app/      (casos de uso *.app.ts, command/, query/)
    infra/
      adapter/<tecnologia>/      # postgres, nestjs, ...
      entry-point/http/          # controller, request/, response/, swagger/
lib/shared/src/                  # librería interna, alias @shared/*
test/
  e2e/                           # *.e2e-spec.ts y su soporte (base de datos, E2eApp)
  support/                       # utilidades de las pruebas unitarias, alias @test/*
```
Detalle en [ARCHITECTURE.md](ARCHITECTURE.md).

## Guidelines
- **Arquitectura hexagonal + CQRS.** `domain` no depende de nada externo; `app` depende solo de `domain`; `infra` implementa los puertos. Los controllers despachan `Command`/`Query` por el bus, no llaman casos de uso directamente.
- **Puertos y adaptadores:** el puerto vive en `domain/port/` con un token `Symbol` (p. ej. `USER_REPOSITORY`); la implementación en `infra/adapter/<tecnologia>/` y se enlaza en el módulo con `provide/useClass`.
- **Value objects** para todo dato de dominio (`@shared/domain/value-object`). Las entidades se crean con `create` (rehidratar) o `register` (nuevo).
- **Persistencia:** el modelo de BD (`*.entity.ts`) es distinto del dominio; un `*-record.mapper.ts` convierte entre ambos. Nunca exponer entidades TypeORM fuera de `infra`.
- **Errores:** lanzar `Exception` (`@shared/domain/error`) con mensajes definidos en `*-error.constant.ts` del contexto. Los fallos de BD se envuelven en `SharedErrorMessages.unexpectedDatabaseError()`.
- **HTTP:** DTOs con `class-validator` en `request/`, respuestas en `response/`, decoradores Swagger en `swagger/` (un `Api<Accion>()` por endpoint).
- **Configuración:** toda variable de entorno nueva se agrega a `env.schema.ts` (Joi), a `.env.example` y a `test/e2e/support/e2e-env.setup.ts`.
- **Pruebas unitarias obligatorias:** todo lo que se desarrolle o cambie lleva sus pruebas unitarias en el mismo cambio: un `*.spec.ts` junto al archivo (dominio, value objects, casos de uso, handlers, adaptadores, guards y controllers), con las dependencias simuladas (`mockOf`, `fakeBus` y los builders de `@test/support`), sin base de datos ni red. La cobertura no baja del 90% (`yarn test:cov` falla si baja). Un endpoint nuevo o un cambio de comportamiento HTTP lleva además su caso en `test/e2e`. No se commitea con pruebas en rojo.
- **Reglas entre contextos:** si una regla depende de datos de dos contextos y dos peticiones pueden romperla a la vez, ambas operaciones toman el mismo lock con `LockRepository.runExclusive(clave, ...)` (`@shared`), con la clave definida en una función compartida (p. ej. `natilleraClientLockKey`).
- **Autenticación:** cada login es una sesión en `auth_sessions`. Los refresh tokens son aleatorios, se guardan solo por su hash y se rotan en cada refresh. Nunca guardar un token en claro ni volver a refresh tokens JWT. Todo endpoint autenticado pasa por `JwtAuthGuard`, que revisa en cada petición que la sesión siga viva y el usuario activo. Lo que deba cortar el acceso de un usuario (logout, desactivación, cambio de contraseña) revoca sus sesiones. Detalle en [ARCHITECTURE.md](ARCHITECTURE.md).
- **Auditoría de escrituras:** quien registra o cambia un dato de negocio auditado (hoy, los abonos) se toma de `request.user.sub` en el controller y viaja en el command. Nunca se acepta del body.
- **Estilo:** Prettier (4 espacios, comillas simples, 120 columnas, **LF**) y ESLint. JSDoc en clases y métodos públicos. Imports compartidos con `@shared/...`.
- **Esquema de BD = migraciones.** Nunca `synchronize`. Todo cambio de esquema es una migración en `app/src/database/migrations/` (`yarn migration:generate app/src/database/migrations/<Nombre>` tras cambiar las entidades; revisar el SQL generado). Se aplican al arrancar si `POSTGRES_MIGRATIONS_RUN=true`, con `yarn migration:run`, o con la tarea de VS Code `db: up`. Una migración ya aplicada no se edita: los cambios van en una nueva.
- **Datos de referencia en migraciones, no en seeders.** Los datos de los que depende el código (roles, módulos y sus permisos, catálogos) se insertan en migraciones idempotentes (`INSERT ... ON CONFLICT DO NOTHING`) con su `down`. No usar seeders que se ejecuten al arrancar la app (`OnApplicationBootstrap`). Cambiar esos datos (p. ej. dar un módulo a un rol) es otra migración. Los datos de prueba o demo de desarrollo local no van en migraciones.

## Git
- Commits en **Conventional Commits** (`feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `build`, `ci`, `perf`, `style`, `revert`), validados por commitlint en el hook `commit-msg`. Ejemplo: `feat(auth): add logout endpoint`.
- El hook `pre-commit` ejecuta lint-staged (prettier + eslint) sobre los `.ts` en staging. No saltarse los hooks.
- No commitear secretos ni `.env`.
