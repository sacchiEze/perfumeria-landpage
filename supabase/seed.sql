-- ============================================================================
-- seed.sql
-- Paso obligatorio tras crear tu usuario administrador en Supabase Auth:
-- 1. En Supabase Dashboard -> Authentication -> Users -> Add user (Auto Confirm)
-- 2. Reemplazá el UUID abajo y ejecutá en SQL Editor:
-- ============================================================================
-- INSERT INTO private.admin_users (user_id)
-- VALUES ('00000000-0000-0000-0000-000000000000')
-- ON CONFLICT (user_id) DO NOTHING;

-- Asegurar fila singleton de configuración de tienda
INSERT INTO public.configuracion_tienda (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;
