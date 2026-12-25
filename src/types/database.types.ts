export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AvailabilityStatusDb = "en_stock" | "a_pedido" | "sin_stock";
export type PerfumeGenderDb = "femenino" | "masculino" | "unisex";
export type PerfumeCategoryDb = "arabe" | "disenador" | "nicho" | "otro";

export interface Database {
  public: {
    Tables: {
      configuracion_tienda: {
        Row: {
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
          como_comprar_items: Json;
          mensaje_whatsapp_general: string;
          updated_at: string;
        };
        Insert: {
          id?: number;
          nombre_tienda?: string;
          whatsapp_numero?: string;
          instagram_handle?: string | null;
          instagram_url?: string | null;
          anuncio_activo?: boolean;
          anuncio_superior?: string | null;
          hero_badge?: string | null;
          hero_titulo?: string;
          hero_subtitulo?: string | null;
          hero_cta_texto?: string;
          medios_pago_texto?: string | null;
          zona_entrega_texto?: string | null;
          como_comprar_items?: Json;
          mensaje_whatsapp_general?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          nombre_tienda?: string;
          whatsapp_numero?: string;
          instagram_handle?: string | null;
          instagram_url?: string | null;
          anuncio_activo?: boolean;
          anuncio_superior?: string | null;
          hero_badge?: string | null;
          hero_titulo?: string;
          hero_subtitulo?: string | null;
          hero_cta_texto?: string;
          medios_pago_texto?: string | null;
          zona_entrega_texto?: string | null;
          como_comprar_items?: Json;
          mensaje_whatsapp_general?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      productos: {
        Row: {
          id: string;
          slug: string;
          marca: string;
          nombre: string;
          concentracion: string | null;
          ml: number;
          genero: PerfumeGenderDb;
          categoria: PerfumeCategoryDb;
          descripcion: string | null;
          notas_olfativas: Json;
          precio_ars: number | null;
          precio_anterior_ars: number | null;
          mostrar_precio_a_pedido: boolean;
          estado_disponibilidad: AvailabilityStatusDb;
          publicado: boolean;
          destacado: boolean;
          tiene_muestra: boolean;
          orden: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          marca: string;
          nombre: string;
          concentracion?: string | null;
          ml: number;
          genero: PerfumeGenderDb;
          categoria: PerfumeCategoryDb;
          descripcion?: string | null;
          notas_olfativas?: Json;
          precio_ars?: number | null;
          precio_anterior_ars?: number | null;
          mostrar_precio_a_pedido?: boolean;
          estado_disponibilidad?: AvailabilityStatusDb;
          publicado?: boolean;
          destacado?: boolean;
          tiene_muestra?: boolean;
          orden?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          marca?: string;
          nombre?: string;
          concentracion?: string | null;
          ml?: number;
          genero?: PerfumeGenderDb;
          categoria?: PerfumeCategoryDb;
          descripcion?: string | null;
          notas_olfativas?: Json;
          precio_ars?: number | null;
          precio_anterior_ars?: number | null;
          mostrar_precio_a_pedido?: boolean;
          estado_disponibilidad?: AvailabilityStatusDb;
          publicado?: boolean;
          destacado?: boolean;
          tiene_muestra?: boolean;
          orden?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      producto_imagenes: {
        Row: {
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
          created_at: string;
        };
        Insert: {
          id?: string;
          producto_id: string;
          storage_path: string;
          public_url: string;
          alt_text?: string | null;
          orden?: number;
          es_portada?: boolean;
          width?: number | null;
          height?: number | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          producto_id?: string;
          storage_path?: string;
          public_url?: string;
          alt_text?: string | null;
          orden?: number;
          es_portada?: boolean;
          width?: number | null;
          height?: number | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "producto_imagenes_producto_id_fkey";
            columns: ["producto_id"];
            isOneToOne: false;
            referencedRelation: "productos";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      set_imagen_portada: {
        Args: {
          p_producto_id: string;
          p_imagen_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
