# Perfumería Boutique — Catálogo Digital & Panel `/admin`

Catálogo boutique mobile-first orientado a conversión directa por WhatsApp y administrable desde el celular, diseñado para operar a **costo `$0/mes`** sobre **Vercel (Hobby)** y un proyecto independiente de **Supabase (Free)**.

---

## Stack y Arquitectura

- **Framework:** Next.js 16 (App Router, `cacheComponents: true`, `partialPrefetching: true`) + TypeScript estricto
- **Estilos y UI:** Tailwind CSS v4, shadcn/ui (Radix Primitives), Lucide Icons y Sonner
- **Base de datos, Auth y Storage:** Supabase independiente (Postgres con RLS estricto, `@supabase/ssr`, Storage público `perfumes` limitado a WebP `<= 512 KB`)
- **Caché:** Componentes/queries cacheadas con `'use cache'`, `cacheLife('days')`, `cacheTag(...)` e invalidación inmediata `updateTag(...)` al guardar cambios desde `/admin`
- **Anti-pausa Supabase Free:** Vercel Schedule privado ([`api/keepalive.ts`](./api/keepalive.ts) + [`vercel.json`](./vercel.json)) ejecutado lunes y jueves a las 09:00 (`America/Argentina/Buenos_Aires`)

---

## Variables de Entorno

Copiá [`.env.example`](./.env.example) a `.env.local` (y cargá las mismas variables en **Vercel → Project Settings → Environment Variables**):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto-id.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_tu_clave_publica
NEXT_PUBLIC_SITE_URL=https://tu-dominio.vercel.app
```

> **Nota de seguridad:** No se requiere `service_role` / `sb_secret` en el frontend ni para el panel `/admin`. Toda escritura está protegida por Supabase Auth (`getClaims()`) + RLS (`private.is_admin()`).

---

## Puesta en Marcha

1. **Base de datos y Storage:** Aplicá [`supabase/migrations/0001_init_boutique_schema.sql`](./supabase/migrations/0001_init_boutique_schema.sql) en el SQL Editor de tu proyecto Supabase.
2. **Usuario administrador único:**
   - En *Supabase Dashboard → Authentication → Sign In / Providers*, desactivá **Allow new users to sign up**.
   - En *Authentication → Users → Add user*, creá tu usuario (con *Auto Confirm User*) y ejecutá:
     ```sql
     INSERT INTO private.admin_users (user_id)
     VALUES ('TU-UUID-AQUI')
     ON CONFLICT (user_id) DO NOTHING;
     ```
3. **Instalar y correr en local:**
   ```bash
   npm install
   npm run dev
   ```

---

## Operación Diaria desde `/admin`

- **Acciones rápidas en 1 toque (mobile & desktop):** Cambiá estado (`En stock`, `A pedido`, `Sin stock`), toggle `Publicado / Oculto` o editá el precio en ARS directamente desde el listado principal.
- **Carga de fotos optimizada:** Las imágenes seleccionadas desde la cámara o galería del celular se comprimen automáticamente a **WebP liviano (~100–200 KB)** en el navegador antes de subir al bucket `perfumes`. Podés elegir portada, reordenar y eliminar limpiando el archivo de Storage.
- **Configuración de tienda:** Editá WhatsApp, Instagram, textos del Hero, pasos de *"Cómo comprar"* y la leyenda global de medios de pago (para sumar GoCuotas u otras promos en 1 clic sin tocar código).

---

## Comandos Útiles

```bash
npm run dev       # Servidor de desarrollo local
npx tsc --noEmit  # Chequeo de tipos TypeScript
npm run lint      # ESLint
npm run build     # Build de producción

# Vercel Schedules (keep-alive Supabase Free)
vercel schedules list
vercel schedules invoke supabase-keepalive
```
