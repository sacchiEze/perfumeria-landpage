import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database, Json } from "@/types/database.types";
import type {
  HowToBuyItem,
  OlfactoryNotes,
  ProductImage,
  PublicProduct,
  StoreConfig,
} from "@/types/domain";

type ProductRow = Database["public"]["Tables"]["productos"]["Row"];
type ImageRow = Database["public"]["Tables"]["producto_imagenes"]["Row"];
type StoreRow = Database["public"]["Tables"]["configuracion_tienda"]["Row"];

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  id: 1,
  nombre_tienda: "Maison Parfum",
  whatsapp_numero: "5491100000000",
  instagram_handle: "@maisonparfum",
  instagram_url: "https://instagram.com/",
  anuncio_activo: true,
  anuncio_superior:
    "Perfumes 100% originales · Entrega inmediata y encargos exclusivos",
  hero_badge: "Curaduría de Fragancias",
  hero_titulo: "Fragancias que dejan huella",
  hero_subtitulo:
    "Perfumería árabe, de diseñador y nicho seleccionada. Atención personalizada directo por WhatsApp.",
  hero_cta_texto: "Ver catálogo",
  medios_pago_texto:
    "Efectivo · Transferencia · Mercado Pago · Consultá cuotas",
  zona_entrega_texto:
    "Retiro coordinado en zona y envíos a todo el país",
  como_comprar_items: [
    {
      titulo: "1. Elegí tu fragancia",
      descripcion:
        "Explorá el catálogo con stock claro y precios actualizados en pesos argentinos.",
    },
    {
      titulo: "2. En stock o por pedido",
      descripcion:
        "Los perfumes en stock tienen entrega inmediata. Los perfumes por encargo se reservan con una seña del 50%.",
    },
    {
      titulo: "3. Pedí en 1 toque por WhatsApp",
      descripcion:
        "Tocá el botón del perfume elegido y se abrirá WhatsApp con los datos listos para coordinar pago y entrega.",
    },
  ],
  mensaje_whatsapp_general:
    "Hola! Vengo desde la web y quería hacer una consulta sobre perfumes.",
  updated_at: "2026-01-01T00:00:00.000Z",
};

const DEMO_PRODUCTS: PublicProduct[] = [
  {
    id: "demo-1",
    slug: "lattafa-khamrah-edp-100ml",
    marca: "Lattafa",
    nombre: "Khamrah",
    concentracion: "EDP",
    ml: 100,
    genero: "unisex",
    categoria: "arabe",
    descripcion:
      "Fragancia especiada y golosa de altísima proyección. Canela cálida, dátiles dulces, praliné y un fondo ambarado avainillado envolvente.",
    notas_olfativas: {
      salida: ["Canela", "Nuez moscada", "Bergamota"],
      corazon: ["Dátiles", "Praliné", "Nardos"],
      fondo: ["Vainilla", "Haba tonka", "Benjuí", "Madera de ámbar"],
    },
    precio_ars: 68000,
    precio_anterior_ars: 79000,
    mostrar_precio_a_pedido: false,
    estado_disponibilidad: "en_stock",
    destacado: true,
    tiene_muestra: true,
    orden: 1,
    imagenes: [
      {
        id: "demo-img-1a",
        producto_id: "demo-1",
        storage_path: "demo/khamrah-1",
        public_url:
          "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=80",
        alt_text: "Lattafa Khamrah 100ml",
        orden: 0,
        es_portada: true,
        width: 900,
        height: 1125,
        size_bytes: null,
      },
      {
        id: "demo-img-1b",
        producto_id: "demo-1",
        storage_path: "demo/khamrah-2",
        public_url:
          "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=900&q=80",
        alt_text: "Detalle de frasco Lattafa Khamrah",
        orden: 1,
        es_portada: false,
        width: 900,
        height: 1125,
        size_bytes: null,
      },
    ],
  },
  {
    id: "demo-2",
    slug: "dior-sauvage-edp-100ml",
    marca: "Dior",
    nombre: "Sauvage",
    concentracion: "EDP",
    ml: 100,
    genero: "masculino",
    categoria: "disenador",
    descripcion:
      "Frescura vibrante de bergamota de Calabria fusionada con pimienta de Sichuan, lavanda aromática y un acorde ambarado de ambroxan.",
    notas_olfativas: {
      salida: ["Bergamota de Calabria"],
      corazon: ["Pimienta de Sichuan", "Lavanda", "Anís estrellado"],
      fondo: ["Ambroxan", "Vainilla"],
    },
    precio_ars: 215000,
    precio_anterior_ars: null,
    mostrar_precio_a_pedido: false,
    estado_disponibilidad: "en_stock",
    destacado: true,
    tiene_muestra: true,
    orden: 2,
    imagenes: [
      {
        id: "demo-img-2a",
        producto_id: "demo-2",
        storage_path: "demo/sauvage-1",
        public_url:
          "https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=900&q=80",
        alt_text: "Dior Sauvage EDP 100ml",
        orden: 0,
        es_portada: true,
        width: 900,
        height: 1125,
        size_bytes: null,
      },
      {
        id: "demo-img-2b",
        producto_id: "demo-2",
        storage_path: "demo/sauvage-2",
        public_url:
          "https://images.unsplash.com/photo-1587017539504-67cfbddac569?auto=format&fit=crop&w=900&q=80",
        alt_text: "Presentación Dior Sauvage",
        orden: 1,
        es_portada: false,
        width: 900,
        height: 1125,
        size_bytes: null,
      },
    ],
  },
  {
    id: "demo-3",
    slug: "parfums-de-marly-delina-edp-75ml",
    marca: "Parfums de Marly",
    nombre: "Delina",
    concentracion: "EDP",
    ml: 75,
    genero: "femenino",
    categoria: "nicho",
    descripcion:
      "Bouquet floral luminoso dominado por la rosa turca, el lichi jugoso y el ruibarbo, sobre un fondo aterciopelado de almizcle y cachemira.",
    notas_olfativas: {
      salida: ["Lichi", "Ruibarbo", "Bergamota"],
      corazon: ["Rosa turca", "Peonía", "Pétalos"],
      fondo: ["Cachemira", "Almizcle blanco", "Incienso"],
    },
    precio_ars: 395000,
    precio_anterior_ars: null,
    mostrar_precio_a_pedido: true,
    estado_disponibilidad: "a_pedido",
    destacado: true,
    tiene_muestra: true,
    orden: 3,
    imagenes: [
      {
        id: "demo-img-3a",
        producto_id: "demo-3",
        storage_path: "demo/delina-1",
        public_url:
          "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=900&q=80",
        alt_text: "Parfums de Marly Delina 75ml",
        orden: 0,
        es_portada: true,
        width: 900,
        height: 1125,
        size_bytes: null,
      },
      {
        id: "demo-img-3b",
        producto_id: "demo-3",
        storage_path: "demo/delina-2",
        public_url:
          "https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?auto=format&fit=crop&w=900&q=80",
        alt_text: "Frasco rosa Delina",
        orden: 1,
        es_portada: false,
        width: 900,
        height: 1125,
        size_bytes: null,
      },
    ],
  },
  {
    id: "demo-4",
    slug: "xerjoff-erba-pura-edp-100ml",
    marca: "Xerjoff",
    nombre: "Erba Pura",
    concentracion: "EDP",
    ml: 100,
    genero: "unisex",
    categoria: "nicho",
    descripcion:
      "Explosión mediterránea de cítricos sicilianos y frutas exóticas sobre un acorde aterciopelado de almizcle blanco y vainilla de Madagascar.",
    notas_olfativas: {
      salida: ["Naranja siciliana", "Bergamota", "Limón"],
      corazon: ["Frutas mediterráneas"],
      fondo: ["Almizcle blanco", "Vainilla", "Ámbar"],
    },
    precio_ars: null,
    precio_anterior_ars: null,
    mostrar_precio_a_pedido: false,
    estado_disponibilidad: "sin_stock",
    destacado: false,
    tiene_muestra: false,
    orden: 4,
    imagenes: [
      {
        id: "demo-img-4a",
        producto_id: "demo-4",
        storage_path: "demo/erbapura-1",
        public_url:
          "https://images.unsplash.com/photo-1563170351-be82bc888aa4?auto=format&fit=crop&w=900&q=80",
        alt_text: "Xerjoff Erba Pura 100ml",
        orden: 0,
        es_portada: true,
        width: 900,
        height: 1125,
        size_bytes: null,
      },
    ],
  },
];

function parseOlfactoryNotes(raw: Json): OlfactoryNotes {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { salida: [], corazon: [], fondo: [] };
  }
  const obj = raw as Record<string, unknown>;
  const toStringArray = (val: unknown) =>
    Array.isArray(val) ? val.filter((v): v is string => typeof v === "string") : [];

  return {
    salida: toStringArray(obj.salida),
    corazon: toStringArray(obj.corazon),
    fondo: toStringArray(obj.fondo),
  };
}

function parseHowToBuyItems(raw: Json): HowToBuyItem[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_STORE_CONFIG.como_comprar_items;
  }
  const items = raw
    .filter(
      (item): item is { [key: string]: Json | undefined } =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item),
    )
    .map((item) => ({
      titulo: typeof item.titulo === "string" ? item.titulo : "",
      descripcion: typeof item.descripcion === "string" ? item.descripcion : "",
    }))
    .filter((item) => item.titulo.length > 0 && item.descripcion.length > 0);

  return items.length > 0 ? items : DEFAULT_STORE_CONFIG.como_comprar_items;
}

function sortProductImages(images: ImageRow[]): ProductImage[] {
  return [...images]
    .sort((a, b) => {
      if (a.es_portada !== b.es_portada) return a.es_portada ? -1 : 1;
      return a.orden - b.orden;
    })
    .map((img) => ({
      id: img.id,
      producto_id: img.producto_id,
      storage_path: img.storage_path,
      public_url: img.public_url,
      alt_text: img.alt_text,
      orden: img.orden,
      es_portada: img.es_portada,
      width: img.width,
      height: img.height,
      size_bytes: img.size_bytes,
    }));
}

/**
 * Sanitiza el precio antes de enviarlo al frontend público:
 * - sin_stock -> nunca expone precio ni promo
 * - a_pedido con mostrar_precio_a_pedido = false -> oculta precio y promo
 */
export function mapToPublicProduct(
  row: ProductRow & { imagenes?: ImageRow[] | null },
): PublicProduct {
  const shouldExposePrice =
    row.estado_disponibilidad === "en_stock" ||
    (row.estado_disponibilidad === "a_pedido" && row.mostrar_precio_a_pedido);

  const sanitizedPrice = shouldExposePrice ? row.precio_ars : null;
  const sanitizedPrevious =
    shouldExposePrice &&
    row.precio_anterior_ars !== null &&
    sanitizedPrice !== null &&
    row.precio_anterior_ars > sanitizedPrice
      ? row.precio_anterior_ars
      : null;

  return {
    id: row.id,
    slug: row.slug,
    marca: row.marca,
    nombre: row.nombre,
    concentracion: row.concentracion,
    ml: row.ml,
    genero: row.genero,
    categoria: row.categoria,
    descripcion: row.descripcion,
    notas_olfativas: parseOlfactoryNotes(row.notas_olfativas),
    precio_ars: sanitizedPrice,
    precio_anterior_ars: sanitizedPrevious,
    mostrar_precio_a_pedido: row.mostrar_precio_a_pedido,
    estado_disponibilidad: row.estado_disponibilidad,
    destacado: row.destacado,
    tiene_muestra: row.tiene_muestra,
    orden: row.orden,
    imagenes: sortProductImages(row.imagenes ?? []),
  };
}

function mapStoreConfig(row: StoreRow): StoreConfig {
  return {
    id: row.id,
    nombre_tienda: row.nombre_tienda,
    whatsapp_numero: row.whatsapp_numero,
    instagram_handle: row.instagram_handle,
    instagram_url: row.instagram_url,
    anuncio_activo: row.anuncio_activo,
    anuncio_superior: row.anuncio_superior,
    hero_badge: row.hero_badge,
    hero_titulo: row.hero_titulo,
    hero_subtitulo: row.hero_subtitulo,
    hero_cta_texto: row.hero_cta_texto,
    medios_pago_texto: row.medios_pago_texto,
    zona_entrega_texto: row.zona_entrega_texto,
    como_comprar_items: parseHowToBuyItems(row.como_comprar_items),
    mensaje_whatsapp_general: row.mensaje_whatsapp_general,
    updated_at: row.updated_at,
  };
}

export async function getStoreConfig(): Promise<StoreConfig> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAGS.TIENDA);

  const supabase = createPublicClient();
  if (!supabase) {
    return DEFAULT_STORE_CONFIG;
  }

  const { data, error } = await supabase
    .from("configuracion_tienda")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    return DEFAULT_STORE_CONFIG;
  }

  return mapStoreConfig(data);
}

export async function getPublicCatalog(): Promise<PublicProduct[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAGS.CATALOGO);

  const supabase = createPublicClient();
  if (!supabase) {
    return DEMO_PRODUCTS;
  }

  const { data, error } = await supabase
    .from("productos")
    .select("*, imagenes:producto_imagenes(*)")
    .eq("publicado", true)
    .order("destacado", { ascending: false })
    .order("orden", { ascending: true })
    .order("created_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data.map((row) => mapToPublicProduct(row));
}

export async function getPublicProductBySlug(
  slug: string,
): Promise<PublicProduct | null> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAGS.CATALOGO, CACHE_TAGS.perfume(slug));

  const supabase = createPublicClient();
  if (!supabase) {
    return DEMO_PRODUCTS.find((item) => item.slug === slug) ?? null;
  }

  const { data, error } = await supabase
    .from("productos")
    .select("*, imagenes:producto_imagenes(*)")
    .eq("slug", slug)
    .eq("publicado", true)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapToPublicProduct(data);
}

export async function getAllPublicSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("days");
  cacheTag(CACHE_TAGS.CATALOGO);

  const supabase = createPublicClient();
  if (!supabase) {
    return DEMO_PRODUCTS.map((p) => p.slug);
  }

  const { data, error } = await supabase
    .from("productos")
    .select("slug")
    .eq("publicado", true);

  if (error || !data) {
    return [];
  }

  return data.map((item) => item.slug);
}
