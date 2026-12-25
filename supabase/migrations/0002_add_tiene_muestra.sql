-- ============================================================================
-- 0002_add_tiene_muestra.sql
-- Agrega indicador de muestra/decant disponible para probar personalmente
-- ============================================================================

ALTER TABLE public.productos
ADD COLUMN IF NOT EXISTS tiene_muestra boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.productos.tiene_muestra IS
  'Indica si hay muestra/decant disponible para que el cliente huela la fragancia personalmente antes de encargar.';
