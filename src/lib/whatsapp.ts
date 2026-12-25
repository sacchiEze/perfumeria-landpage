import { formatARS } from "@/lib/format";
import type { PublicProduct, StoreConfig } from "@/types/domain";

export function sanitizeWhatsAppNumber(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function buildWhatsAppUrl(phoneNumber: string, message: string): string {
  const digits = sanitizeWhatsAppNumber(phoneNumber);
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function buildGeneralWhatsAppUrl(config: StoreConfig): string {
  return buildWhatsAppUrl(config.whatsapp_numero, config.mensaje_whatsapp_general);
}

export function getProductCtaLabel(estado: PublicProduct["estado_disponibilidad"]): string {
  switch (estado) {
    case "en_stock":
      return "Pedir por WhatsApp";
    case "a_pedido":
      return "Encargar por WhatsApp";
    case "sin_stock":
      return "Consultar por WhatsApp";
  }
}

export function buildProductWhatsAppMessage(
  product: PublicProduct,
  canonicalUrl?: string,
): string {
  const specParts = [product.concentracion, `${product.ml}ml`].filter(Boolean).join(" ");
  const fullName = `*${product.marca} ${product.nombre}* (${specParts})`;
  const linkSuffix = canonicalUrl ? `\n\nLink: ${canonicalUrl}` : "";

  if (product.estado_disponibilidad === "en_stock") {
    const priceText = product.precio_ars ? ` a *${formatARS(product.precio_ars)}*` : "";
    return `Hola! Quiero pedir el perfume ${fullName} con entrega inmediata${priceText}. ¿Cómo coordinamos pago y entrega?${linkSuffix}`;
  }

  if (product.estado_disponibilidad === "a_pedido") {
    if (product.mostrar_precio_a_pedido && product.precio_ars !== null) {
      if (product.tiene_muestra) {
        return `Hola! Quiero encargar a pedido (con seña del 50%) o coordinar para probar la muestra de ${fullName} - *${formatARS(product.precio_ars)}*. ¿Qué demora estimada tiene?${linkSuffix}`;
      }
      return `Hola! Quiero encargar a pedido (con seña del 50%) el perfume ${fullName} - *${formatARS(product.precio_ars)}*. ¿Qué demora estimada tiene?${linkSuffix}`;
    }
    if (product.tiene_muestra) {
      return `Hola! Quiero consultar precio, demora para encargar a pedido y coordinar para probar la muestra de ${fullName}.${linkSuffix}`;
    }
    return `Hola! Quiero consultar precio y demora para encargar a pedido el perfume ${fullName}.${linkSuffix}`;
  }

  return `Hola! Vi en la web el perfume ${fullName} sin stock. ¿Tienen fecha de reingreso o alguno similar para recomendarme?${linkSuffix}`;
}

export function buildProductWhatsAppUrl(
  product: PublicProduct,
  config: StoreConfig,
  canonicalUrl?: string,
): string {
  return buildWhatsAppUrl(
    config.whatsapp_numero,
    buildProductWhatsAppMessage(product, canonicalUrl),
  );
}
