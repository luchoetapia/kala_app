# Cala Agenda

SaaS de turnos para negocios de belleza. Monorepo con pnpm:

- `apps/api`: API en Express, con Better Auth, Drizzle y Postgres
- `apps/frontend`: panel en React con Vite y Tailwind
- `packages/shared`: tipos y reglas que comparten la API y el front

## Levantarlo en local

Hace falta Node 22.22 o superior, pnpm y Docker.

```bash
docker run -d --name cala-db --restart unless-stopped \
  -p 127.0.0.1:5432:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=cala_app \
  -v cala-db-data:/var/lib/postgresql/data postgres:17

pnpm install
cp apps/api/.env.example apps/api/.env   # y completar las claves
cp apps/frontend/.env.example apps/frontend/.env

pnpm --filter @kala_app/api db:migrate   # crea las tablas y el rol kala_app
pnpm --filter @kala_app/api db:role      # le pone a kala_app la clave de DATABASE_URL
pnpm --filter @kala_app/api db:seed      # carga planes y herramientas sueltas, sin precios
pnpm --filter @kala_app/api dev
pnpm --filter ./apps/frontend dev        # en otra terminal, http://localhost:5173
```

`BETTER_AUTH_SECRET` se genera con `openssl rand -base64 32`. En desarrollo los emails salen por la consola de la API.

## Pruebas

```bash
pnpm --filter ./apps/frontend test       # no necesita la base
pnpm --filter @kala_app/api test
pnpm --filter @kala_app/api build        # revisa los tipos
```

Usan el servidor de `DATABASE_ADMIN_URL`, en una base aparte (`kala_test`) que se borra y se crea en cada corrida. Solo corren contra un Postgres local.

## Comandos

Se corren con `pnpm --filter @kala_app/api cli <comando>`:

| Comando | Para qué |
|---|---|
| `business:create --owner <email> --name <nombre> --slug <subdominio> --plan <plan> [--until AAAA-MM-DD]` | Dar de alta un negocio; la dueña ya tiene que estar registrada |
| `business:plan --slug <subdominio> --plan <plan> [--until AAAA-MM-DD]` | Cambiar o renovar el plan; `--until nunca` quita el vencimiento |
| `business:addon --slug <subdominio> --key <extra> [--quantity 2] [--until AAAA-MM-DD]` | Sumar una herramienta suelta; con `--end` se termina |
| `catalog:item --key <clave> [--name] [--features] [--limits] [--no-for-sale]` | Crear o editar un plan o extra |
| `catalog:price --key <clave> --amount 29900 [--from AAAA-MM-DD]` | Agregar un precio, ahora o programado |

## Cómo se controla el acceso

1. `requireBusiness` identifica a la persona y su negocio, y deja `res.locals.ctx`.
2. Cada servicio exige lo que necesita con `assertFeature`, `assertWritable` y `assertWithinLimit`. Van en el servicio, no en la ruta, porque el chat de IA y el MCP no pasan por las rutas.
3. Los datos de un negocio se consultan solo dentro de `withBusiness`.

**Al crear una tabla con datos de un negocio:** lleva `business_id`, una política como las de `src/db/schema/access.ts` y una migración que le dé permisos a `kala_app`.

`src/db/schema/auth.ts` lo genera `auth:schema`; no se edita a mano.

## Producción

Todavía no se probó en un servidor. Lo que hay que tener en cuenta:

- **Supabase:** desactivar la Data API. `DATABASE_URL` usa el rol `kala_app` (por el pooler, `kala_app.<proyecto>`); la API no arranca con un rol que saltee RLS. `DATABASE_ADMIN_URL` es solo para migraciones y comandos: no va en el servidor de la API.
- **Imágenes:** `SUPABASE_BUCKET` es `logos_perfiles_prod`, público. `SUPABASE_PRIVATE_BUCKET` es `trabajos_prod`, **privado**: ahí van las fotos de clientes, y se ven con enlaces que vencen. Los dos, hasta 2 MB y solo webp, png y jpeg. `SUPABASE_SECRET_KEY` va solo en el servidor de la API.
- **Front:** compilarlo con `VITE_API_URL` apuntando a la API.
- **Región:** la API y la base en la misma, porque cada pedido hace varias consultas.
- **Emails:** con `NODE_ENV=production` la API no arranca hasta configurar un proveedor en `src/email/sendEmail.ts`.
- **IP real:** `CLIENT_IP_HEADER` es el encabezado donde el hosting pone la IP del cliente. Tiene que ser uno que el hosting pise siempre, o cualquiera podría falsearlo para esquivar el límite de intentos de login.
- **Google y Facebook:** registrar `<API_URL>/api/auth/callback/google` y `/facebook` como URL de retorno.
