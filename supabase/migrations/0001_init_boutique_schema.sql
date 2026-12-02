-- ============================================================================
-- 0001_init_boutique_schema.sql
-- Proyecto Supabase 100% Independiente - Perfumería Boutique ($0/mes Free)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

-- 1. Esquema privado de autorización para Administrador Único (Defense in Depth)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE TABLE IF NOT EXISTS private.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private.admin_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM private.admin_users
    WHERE user_id = (SELECT auth.uid())
  );
$fn$;

REVOKE EXECUTE ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- Trigger utilitario para mantener updated_at actualizado
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $fn$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$fn$;

-- 2. Tabla singleton: public.configuracion_tienda
CREATE TABLE IF NOT EXISTS public.configuracion_tienda (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  nombre_tienda text NOT NULL DEFAULT 'Maison Parfum',
  whatsapp_numero text NOT NULL DEFAULT '5491100000000'
    CHECK (whatsapp_numero ~ '^[1-9][0-9]{9,14}$'),
  instagram_handle text DEFAULT '@maisonparfum',
  instagram_url text DEFAULT 'https://instagram.com/',
  anuncio_activo boolean NOT NULL DEFAULT true,
  anuncio_superior text DEFAULT 'Perfumes 100% originales · Entrega inmediata y encargos exclusivos',
  hero_badge text DEFAULT 'Curaduría de Fragancias',
  hero_titulo text NOT NULL DEFAULT 'Fragancias que dejan huella',
  hero_subtitulo text NOT NULL DEFAULT 'Perfumería árabe, de diseñador y nicho seleccionada. Atención personalizada directo por WhatsApp.',
  hero_cta_texto text NOT NULL DEFAULT 'Explorar catálogo',
  medios_pago_texto text NOT NULL DEFAULT 'Efectivo · Transferencia · Mercado Pago · Consultá cuotas',
  zona_entrega_texto text NOT NULL DEFAULT 'Retiro coordinado y envíos a domicilio / todo el país',
  como_comprar_items jsonb NOT NULL DEFAULT '[
    {
      "titulo": "1. Elegí tu fragancia",
      "descripcion": "Explorá el catálogo actualizado con precios claros en pesos argentinos y disponibilidad en tiempo real."
    },
    {
      "titulo": "2. En stock o por pedido",
      "descripcion": "Los perfumes en stock tienen entrega inmediata. Los perfumes por encargo se reservan con una seña del 50% y el saldo contra entrega."
    },
    {
      "titulo": "3. Coordiná por WhatsApp",
      "descripcion": "Tocá el botón en el perfume elegido y se abrirá WhatsApp con los datos listos para coordinar pago y entrega."
    }
  ]'::jsonb CHECK (jsonb_typeof(como_comprar_items) = 'array'),
  mensaje_whatsapp_general text NOT NULL DEFAULT 'Hola! Vengo desde la web y quería hacer una consulta sobre perfumes.',
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_configuracion_tienda_updated_at ON public.configuracion_tienda;
CREATE TRIGGER trg_configuracion_tienda_updated_at
  BEFORE UPDATE ON public.configuracion_tienda
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.configuracion_tienda (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 3. Tabla principal: public.productos
CREATE TABLE IF NOT EXISTS public.productos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE
    CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 140),
  marca text NOT NULL CHECK (char_length(btrim(marca)) >= 1),
  nombre text NOT NULL CHECK (char_length(btrim(nombre)) >= 1),
  concentracion text DEFAULT 'EDP',
  ml integer NOT NULL CHECK (ml > 0 AND ml <= 1000),
  genero text NOT NULL CHECK (genero IN ('femenino', 'masculino', 'unisex')),
  categoria text NOT NULL CHECK (categoria IN ('arabe', 'disenador', 'nicho', 'otro')),
  descripcion text,
  notas_olfativas jsonb NOT NULL DEFAULT '{"salida":[],"corazon":[],"fondo":[]}'::jsonb
    CHECK (jsonb_typeof(notas_olfativas) = 'object'),
  precio_ars numeric(12,2) CHECK (precio_ars IS NULL OR precio_ars > 0),
  precio_anterior_ars numeric(12,2) CHECK (precio_anterior_ars IS NULL OR precio_anterior_ars > 0),
  mostrar_precio_a_pedido boolean NOT NULL DEFAULT false,
  estado_disponibilidad text NOT NULL DEFAULT 'en_stock'
    CHECK (estado_disponibilidad IN ('en_stock', 'a_pedido', 'sin_stock')),
  publicado boolean NOT NULL DEFAULT false,
  destacado boolean NOT NULL DEFAULT false,
  orden integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT chk_en_stock_requiere_precio CHECK (
    NOT (publicado = true AND estado_disponibilidad = 'en_stock' AND precio_ars IS NULL)
  ),
  CONSTRAINT chk_promo_valida CHECK (
    precio_anterior_ars IS NULL OR precio_ars IS NULL OR precio_anterior_ars > precio_ars
  )
);

DROP TRIGGER IF EXISTS trg_productos_updated_at ON public.productos;
CREATE TRIGGER trg_productos_updated_at
  BEFORE UPDATE ON public.productos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Tabla relacional de galería: public.producto_imagenes
CREATE TABLE IF NOT EXISTS public.producto_imagenes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  producto_id uuid NOT NULL REFERENCES public.productos(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  public_url text NOT NULL,
  alt_text text,
  orden integer NOT NULL DEFAULT 0 CHECK (orden >= 0),
  es_portada boolean NOT NULL DEFAULT false,
  width integer CHECK (width IS NULL OR width > 0),
  height integer CHECK (height IS NULL OR height > 0),
  size_bytes integer CHECK (size_bytes IS NULL OR (size_bytes > 0 AND size_bytes <= 524288)),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Índices estratégicos
CREATE INDEX IF NOT EXISTS productos_publicos_catalogo_idx
  ON public.productos (destacado DESC, orden ASC, created_at DESC)
  WHERE publicado = true;

CREATE INDEX IF NOT EXISTS productos_marca_idx
  ON public.productos (marca);

CREATE INDEX IF NOT EXISTS productos_filtros_publicos_idx
  ON public.productos (categoria, genero, estado_disponibilidad)
  WHERE publicado = true;

CREATE INDEX IF NOT EXISTS producto_imagenes_producto_orden_idx
  ON public.producto_imagenes (producto_id, es_portada DESC, orden ASC);

CREATE UNIQUE INDEX IF NOT EXISTS producto_imagenes_unica_portada_idx
  ON public.producto_imagenes (producto_id)
  WHERE es_portada = true;

-- 6. Grants explícitos + Políticas RLS estrictas
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.configuracion_tienda TO anon, authenticated;
GRANT INSERT, UPDATE ON public.configuracion_tienda TO authenticated;

GRANT SELECT ON public.productos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.productos TO authenticated;

GRANT SELECT ON public.producto_imagenes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.producto_imagenes TO authenticated;

ALTER TABLE public.configuracion_tienda ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.producto_imagenes ENABLE ROW LEVEL SECURITY;

-- RLS configuracion_tienda
CREATE POLICY "configuracion_select_publico"
  ON public.configuracion_tienda FOR SELECT
  TO anon, authenticated USING (true);

CREATE POLICY "configuracion_update_admin"
  ON public.configuracion_tienda FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- RLS productos
CREATE POLICY "productos_select_publicados"
  ON public.productos FOR SELECT
  TO anon USING (publicado = true);

CREATE POLICY "productos_select_admin"
  ON public.productos FOR SELECT
  TO authenticated USING (publicado = true OR (SELECT private.is_admin()));

CREATE POLICY "productos_insert_admin"
  ON public.productos FOR INSERT
  TO authenticated WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "productos_update_admin"
  ON public.productos FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "productos_delete_admin"
  ON public.productos FOR DELETE
  TO authenticated USING ((SELECT private.is_admin()));

-- RLS producto_imagenes
CREATE POLICY "imagenes_select_publicados"
  ON public.producto_imagenes FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.productos p
      WHERE p.id = producto_imagenes.producto_id AND p.publicado = true
    )
  );

CREATE POLICY "imagenes_select_admin"
  ON public.producto_imagenes FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_admin()) OR EXISTS (
      SELECT 1 FROM public.productos p
      WHERE p.id = producto_imagenes.producto_id AND p.publicado = true
    )
  );

CREATE POLICY "imagenes_insert_admin"
  ON public.producto_imagenes FOR INSERT
  TO authenticated WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "imagenes_update_admin"
  ON public.producto_imagenes FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

CREATE POLICY "imagenes_delete_admin"
  ON public.producto_imagenes FOR DELETE
  TO authenticated USING ((SELECT private.is_admin()));

-- 7. RPC transaccional para cambiar la portada sin violar el índice único parcial
CREATE OR REPLACE FUNCTION public.set_imagen_portada(p_producto_id uuid, p_imagen_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT (SELECT private.is_admin()) THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;

  UPDATE public.producto_imagenes
  SET es_portada = false
  WHERE producto_id = p_producto_id AND es_portada = true;

  UPDATE public.producto_imagenes
  SET es_portada = true
  WHERE id = p_imagen_id AND producto_id = p_producto_id;
END;
$fn$;

REVOKE EXECUTE ON FUNCTION public.set_imagen_portada(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_imagen_portada(uuid, uuid) TO authenticated;

-- 8. Storage Bucket 'perfumes' + Políticas RLS en storage.objects
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'perfumes',
  'perfumes',
  true,
  524288,
  ARRAY['image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY "storage_perfumes_select_admin"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'perfumes' AND (SELECT private.is_admin()));

CREATE POLICY "storage_perfumes_insert_admin"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'perfumes'
    AND (storage.foldername(name))[1] = 'productos'
    AND (SELECT private.is_admin())
  );

CREATE POLICY "storage_perfumes_update_admin"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'perfumes' AND (SELECT private.is_admin()))
  WITH CHECK (bucket_id = 'perfumes' AND (SELECT private.is_admin()));

CREATE POLICY "storage_perfumes_delete_admin"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'perfumes' AND (SELECT private.is_admin()));
