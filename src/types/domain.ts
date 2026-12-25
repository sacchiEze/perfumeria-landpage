import { z } from "zod";

export const AVAILABILITY_VALUES = ["en_stock", "a_pedido", "sin_stock"] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_VALUES)[number];

export const GENDER_VALUES = ["femenino", "masculino", "unisex"] as const;
export type PerfumeGender = (typeof GENDER_VALUES)[number];

export const CATEGORY_VALUES = ["arabe", "disenador", "nicho", "otro"] as const;
export type PerfumeCategory = (typeof CATEGORY_VALUES)[number];

export interface OlfactoryNotes {
  salida: string[];
  corazon: string[];
  fondo: string[];
}

export interface HowToBuyItem {
  titulo: string;
  descripcion: string;
}

export interface ProductImage {
  id: string;
  producto_id: string;
  storage_path: string;
  public_url: string;
  alt_text: string | null;
  orden: number;
  es_portada: boolean;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
}

export interface PublicProduct {
  id: string;
  slug: string;
  marca: string;
  nombre: string;
  concentracion: string | null;
  ml: number;
  genero: PerfumeGender;
  categoria: PerfumeCategory;
  descripcion: string | null;
  notas_olfativas: OlfactoryNotes;
  /** Sanitizado en servidor: null si sin_stock o si a_pedido con mostrar_precio_a_pedido = false */
  precio_ars: number | null;
  /** Sanitizado en servidor: null cuando no hay promo o precio oculto */
  precio_anterior_ars: number | null;
  mostrar_precio_a_pedido: boolean;
  estado_disponibilidad: AvailabilityStatus;
  destacado: boolean;
  tiene_muestra: boolean;
  orden: number;
  imagenes: ProductImage[];
}

export interface AdminProduct extends PublicProduct {
  /** En /admin siempre se conserva el precio real almacenado en DB */
  publicado: boolean;
  created_at: string;
  updated_at: string;
}

export interface StoreConfig {
  id: number;
  nombre_tienda: string;
  whatsapp_numero: string;
  instagram_handle: string | null;
  instagram_url: string | null;
  anuncio_activo: boolean;
  anuncio_superior: string | null;
  hero_badge: string | null;
  hero_titulo: string;
  hero_subtitulo: string | null;
  hero_cta_texto: string;
  medios_pago_texto: string | null;
  zona_entrega_texto: string | null;
  como_comprar_items: HowToBuyItem[];
  mensaje_whatsapp_general: string;
  updated_at: string;
}

export const olfactoryNotesSchema = z.object({
  salida: z.array(z.string().trim().min(1)).default([]),
  corazon: z.array(z.string().trim().min(1)).default([]),
  fondo: z.array(z.string().trim().min(1)).default([]),
});

export const productFormSchema = z
  .object({
    marca: z.string().trim().min(1, "Ingresá la marca").max(80),
    nombre: z.string().trim().min(1, "Ingresá el nombre del perfume").max(120),
    slug: z
      .string()
      .trim()
      .min(3, "El slug debe tener al menos 3 caracteres")
      .max(140)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug inválido (solo minúsculas, números y guiones)"),
    concentracion: z.string().trim().max(40).nullable().optional(),
    ml: z.coerce.number().int().min(1, "Mínimo 1 ml").max(1000, "Máximo 1000 ml"),
    genero: z.enum(GENDER_VALUES),
    categoria: z.enum(CATEGORY_VALUES),
    descripcion: z.string().trim().max(2000).nullable().optional(),
    notas_olfativas: olfactoryNotesSchema,
    precio_ars: z.number().positive("El precio debe ser mayor a 0").nullable(),
    precio_anterior_ars: z.number().positive("El precio anterior debe ser mayor a 0").nullable(),
    mostrar_precio_a_pedido: z.boolean().default(false),
    estado_disponibilidad: z.enum(AVAILABILITY_VALUES),
    publicado: z.boolean().default(false),
    destacado: z.boolean().default(false),
    tiene_muestra: z.boolean().default(false),
    orden: z.coerce.number().int().min(0).max(9999).default(0),
  })
  .superRefine((data, ctx) => {
    if (data.publicado && data.estado_disponibilidad === "en_stock" && data.precio_ars === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["precio_ars"],
        message: "Un perfume publicado con entrega inmediata requiere un precio en ARS.",
      });
    }
    if (
      data.precio_anterior_ars !== null &&
      data.precio_ars !== null &&
      data.precio_anterior_ars <= data.precio_ars
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["precio_anterior_ars"],
        message: "El precio anterior tachado debe ser mayor al precio actual.",
      });
    }
  });

export type ProductFormInput = z.infer<typeof productFormSchema>;

export const inlinePriceSchema = z.object({
  id: z.string().uuid(),
  precio_ars: z.number().positive("El precio debe ser mayor a 0").nullable(),
});

export const inlineStatusSchema = z.object({
  id: z.string().uuid(),
  estado_disponibilidad: z.enum(AVAILABILITY_VALUES),
  precio_ars: z.number().positive().nullable().optional(),
});

export const inlinePublishSchema = z.object({
  id: z.string().uuid(),
  publicado: z.boolean(),
});

export const howToBuyItemSchema = z.object({
  titulo: z.string().trim().min(1, "Ingresá un título").max(100),
  descripcion: z.string().trim().min(1, "Ingresá una descripción").max(400),
});

export const storeConfigSchema = z.object({
  nombre_tienda: z.string().trim().min(2, "Ingresá el nombre de tu tienda").max(80),
  whatsapp_numero: z
    .string()
    .trim()
    .regex(/^[1-9][0-9]{9,14}$/, "Ingresá el número con código de país sin + ni espacios (ej: 5491123456789)"),
  instagram_handle: z.string().trim().max(60).nullable().optional(),
  instagram_url: z
    .string()
    .trim()
    .url("Ingresá una URL válida de Instagram (https://...)")
    .or(z.literal(""))
    .nullable()
    .optional(),
  anuncio_activo: z.boolean(),
  anuncio_superior: z.string().trim().max(180).nullable().optional(),
  hero_badge: z.string().trim().max(60).nullable().optional(),
  hero_titulo: z.string().trim().min(3, "Ingresá un título principal").max(140),
  hero_subtitulo: z.string().trim().max(320).nullable().optional(),
  hero_cta_texto: z.string().trim().min(2).max(50),
  medios_pago_texto: z.string().trim().max(200).nullable().optional(),
  zona_entrega_texto: z.string().trim().max(200).nullable().optional(),
  como_comprar_items: z.array(howToBuyItemSchema).min(1).max(5),
  mensaje_whatsapp_general: z.string().trim().min(3).max(300),
});

export type StoreConfigInput = z.infer<typeof storeConfigSchema>;
