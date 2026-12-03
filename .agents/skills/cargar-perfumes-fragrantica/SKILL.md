---
name: cargar-perfumes-fragrantica
description: >-
  Carga masivamente perfumes en Supabase (tabla public.productos) a partir de una lista de URLs de
  Fragrantica, extrayendo pirámide olfativa, categoría, género y redactando descripciones boutique
  en español automáticamente. Usar cuando el usuario comparta una o más URLs de Fragrantica o pida
  importar/cargar múltiples perfumes a la base de datos.
---

# Carga Masiva de Perfumes desde Fragrantica (Supabase MCP)

Este skill automatiza la carga de múltiples perfumes en `public.productos` usando el servidor MCP
`supabase_mcp` (`execute_sql`), generando slugs válidos, pirámide olfativa en español y
descripciones listas para la tienda boutique.

## Datos del Proyecto Supabase

- **MCP Server:** `supabase_mcp` (tool `execute_sql`)
- **Project ID:** `bwmmnnpbfkizbqqtzztm` (`perfumeria-boutique`)
  *(Si `execute_sql` devolviera un error de proyecto, verificar con `list_projects`.)*
- **Tabla destino:** `public.productos`

## Contrato de Columnas y Restricciones (`public.productos`)

| Columna | Tipo / Valores válidos | Default recomendado |
| :--- | :--- | :--- |
| `slug` | `text UNIQUE`, regex `^[a-z0-9]+(?:-[a-z0-9]+)*$` (3–140 chars) | `<marca>-<nombre>-<concentracion>-<ml>ml` |
| `marca` | `text NOT NULL` (1–80 chars) | Marca limpia (ej: `Lattafa`, `Maison Alhambra`, `Dior`) |
| `nombre` | `text NOT NULL` (1–120 chars) | Nombre del perfume |
| `concentracion` | `text` (hasta 40 chars): `EDP`, `EDT`, `Parfum`, `Extrait`, `Cologne` | `'EDP'` |
| `ml` | `integer` (1–1000) | `100` (o tamaño estándar oficial / indicado por el usuario) |
| `genero` | `'femenino' \| 'masculino' \| 'unisex'` | Según Fragrantica |
| `categoria` | `'arabe' \| 'disenador' \| 'nicho' \| 'otro'` | Según casa perfumera |
| `descripcion` | `text` (hasta 2000 chars) | Redactada automáticamente en español |
| `notas_olfativas` | `jsonb` `{"salida":[],"corazon":[],"fondo":[]}` | Pirámide olfativa en español |
| `precio_ars` | `numeric(12,2)` `NULL` o `> 0` | `NULL` si no fue provisto |
| `precio_anterior_ars` | `numeric(12,2)` `NULL` o `> precio_ars` | `NULL` |
| `mostrar_precio_a_pedido` | `boolean` | `false` |
| `estado_disponibilidad` | `'en_stock' \| 'a_pedido' \| 'sin_stock'` | `'en_stock'` (o según indique el usuario) |
| `publicado` | `boolean` | `false` (borrador hasta subir fotos y revisar precios) |
| `destacado` | `boolean` | `false` |
| `orden` | `integer` | `0` |

> **Constraints críticos de la DB:**
> 1. `chk_en_stock_requiere_precio`: NO se puede insertar `publicado = true` con `estado_disponibilidad = 'en_stock'` y `precio_ars IS NULL`. Si falta precio, mantener `publicado = false`.
> 2. `chk_promo_valida`: Si existe `precio_anterior_ars` y `precio_ars`, debe cumplirse `precio_anterior_ars > precio_ars`.

---

## Procedimiento Paso a Paso

### Paso 1: Parsear las URLs y metadatos opcionales del usuario

1. Extraer todas las URLs de Fragrantica (`fragrantica.com` o `fragrantica.es`) del mensaje del usuario.
2. Detectar si el usuario adjuntó overrides globales o por línea (ej: precio en ARS, `ml`, `a_pedido` / `en_stock` / `sin_stock`, `publicado`, `destacado`, categoría).
3. Extraer de cada URL el segmento `/perfume/<Marca>/<Nombre>-<ID>.html` para identificar con precisión la casa y el perfume.

### Paso 2: Investigar cada perfume en paralelo

> **Importante:** Fragrantica suele bloquear scraping directo con protecciones anti-bot. **Nunca** intentar evadir CAPTCHAs ni bloqueos. Usar `search_web` en paralelo para obtener los datos indexados.

Para cada perfume, ejecutar búsquedas con `search_web` (ej. `"<Marca>" "<Nombre>" fragrantica notas salida corazon fondo` o `"<Marca>" "<Nombre>" fragrantica notes accords`) y recopilar:

1. **Marca limpia:** Quitar sufijos redundantes de URL (ej. `Lattafa-Perfumes` → `Lattafa`, `Giorgio-Armani` → `Giorgio Armani`, `Parfums-de-Marly` → `Parfums de Marly`).
2. **Nombre del perfume:** Mantener el nombre comercial exacto (ej. `Khamrah`, `Dark Door Sport`, `Sauvage Elixir`).
3. **Concentración:** `EDP`, `EDT`, `Parfum`, `Extrait`, `Cologne`, etc. Si no figura explícitamente, usar `'EDP'`.
4. **Tamaño (`ml`):** Usar el indicado por el usuario; si no lo especificó, usar el formato estándar más común del perfume (normalmente `100`, o `75`/`90`/`50` si es su presentación icónica).
5. **Género:** Mapear a `'femenino'`, `'masculino'` o `'unisex'`.
6. **Categoría:**
   - `'arabe'`: Lattafa, Maison Alhambra, Armaf, Afnan, Rasasi, Al Haramain, Fragrance World, French Avenue, Zimaya, Paris Corner, Swiss Arabian, Orientica, Bharara, Dumont, Ard Al Zaafaran, etc.
   - `'nicho'`: Xerjoff, Parfums de Marly, Creed, Initio, Nishane, Maison Francis Kurkdjian, Byredo, Mancera, Montale, Amouage, Kilian, Diptyque, Le Labo, etc.
   - `'disenador'`: Dior, Chanel, Yves Saint Laurent, Versace, Giorgio Armani, Jean Paul Gaultier, Paco Rabanne, Carolina Herrera, Givenchy, Prada, Guerlain, Valentino, Dolce & Gabbana, Tom Ford, Boss, Calvin Klein, etc.
   - `'otro'`: Cualquier otra casa que no encaje en las anteriores.
7. **Pirámide olfativa (`notas_olfativas`):**
   - Traducir cada nota al español natural con inicial en mayúscula (ej. `"Bergamota"`, `"Canela"`, `"Haba tonka"`, `"Almizcle blanco"`, `"Madera de oud"`).
   - Estructura estricta: `{"salida": [...], "corazon": [...], "fondo": [...]}`.
   - Si la fragancia es lineal (sin división en pirámide), colocar las notas principales en `salida` y dejar `corazon` y `fondo` como `[]` sin inventar notas.

### Paso 3: Redactar descripciones boutique en español

Redactar una descripción concisa y atractiva (2 a 3 oraciones, tono elegante y cercano en español) siguiendo estas reglas:

- **Inspiración (solo cuando aplica y es verificable):** Para perfumes árabes o inspirados cuya referencia sea ampliamente reconocida (ej. Maison Alhambra, Lattafa, Armaf, Fragrance World), abrir la primera línea con:
  `Inspirado en <Perfume Original>.`
  *(No inventar ni adivinar inspiraciones si no son claras.)*
- **Perfil y carácter:** Resumir la familia olfativa, la sensación principal y el tipo de estela/proyección.
- **Ocasión y clima ideal:** Indicar cuándo brilla mejor (uso diario, oficina, noches frescas, salidas, verano, invierno).
- **No repetir la lista cruda de notas** dentro de `descripcion` (la ficha del producto ya renderiza `notas_olfativas` en el componente `OlfactoryNotesSection`).

Ejemplo de estilo buscado:
- *Árabe inspirado:* `"Inspirado en Dior Homme Sport.\nFragancia fresca y sofisticada ideal para uso diario, con un perfil cítrico y amaderado que proyecta energía y elegancia."`
- *Diseñador / Nicho:* `"Bouquet floral luminoso dominado por la rosa turca y el lichi jugoso, sobre un fondo aterciopelado de almizcle y cachemira. Ideal para ocasiones especiales y climas templados."`

### Paso 4: Construir slugs y detectar duplicados

1. Generar el slug siguiendo exactamente la lógica de `src/lib/slug.ts` (`buildPerfumeSlug`):
   - Concatenar: `<marca> <nombre> <concentracion> <ml>ml`
   - Quitar tildes/diacríticos, pasar a minúsculas, reemplazar todo caracter no alfanumérico por `-`, eliminar guiones repetidos o en extremos, truncar a 130 caracteres.
2. Consultar duplicados existentes en Supabase antes de insertar:

```sql
SELECT slug, marca, nombre
FROM public.productos
WHERE slug IN ('slug-1', 'slug-2');
```

3. Informar si algún slug ya existe (por defecto no sobrescribir productos existentes salvo que el usuario lo pida explícitamente).

### Paso 5: Insertar en lote vía `supabase_mcp` (`execute_sql`)

Ejecutar el `INSERT` en lote (en tandas de hasta 15–20 perfumes si la lista es muy grande), escapando comillas simples (`''`) y casteando `notas_olfativas` como `::jsonb`:

```sql
INSERT INTO public.productos (
  slug,
  marca,
  nombre,
  concentracion,
  ml,
  genero,
  categoria,
  descripcion,
  notas_olfativas,
  precio_ars,
  precio_anterior_ars,
  mostrar_precio_a_pedido,
  estado_disponibilidad,
  publicado,
  destacado,
  orden
)
VALUES
  (
    'lattafa-khamrah-edp-100ml',
    'Lattafa',
    'Khamrah',
    'EDP',
    100,
    'unisex',
    'arabe',
    'Fragancia especiada y golosa de altísima proyección. Combina calidez avainillada con acordes dulces y ambarados, ideal para noches frescas y climas de otoño-invierno.',
    '{"salida":["Canela","Nuez moscada","Bergamota"],"corazon":["Dátiles","Praliné","Nardos"],"fondo":["Vainilla","Haba tonka","Benjuí","Madera de ámbar"]}'::jsonb,
    NULL,
    NULL,
    false,
    'en_stock',
    false,
    false,
    0
  )
ON CONFLICT (slug) DO NOTHING
RETURNING id, slug, marca, nombre, concentracion, ml, genero, categoria, precio_ars, estado_disponibilidad, publicado;
```

### Paso 6: Verificar resultado y reportar al usuario

1. Confirmar que el `RETURNING` devolvió todos los perfumes nuevos esperados y que no hubo errores de constraints.
2. Mostrar una tabla resumen en Markdown con: **Perfume**, **Slug**, **Cat. / Género**, **Precio ARS**, **Estado**, **Publicado** (y listar aparte si alguno se omitió por duplicado o URL inválida).
3. Incluir un breve recordatorio operativo:
   - Los perfumes cargados como borrador (`publicado = false`) ya están disponibles en `/admin/perfumes` para cargar sus fotos (`.webp`), ajustar precios y publicarlos.
   - Si algún perfume se insertó directamente con `publicado = true`, recordar que el catálogo público usa caché (`cacheLife("days")` con tag `catalogo`), por lo que guardar o editar cualquier producto en `/admin` invalida la caché al instante.
