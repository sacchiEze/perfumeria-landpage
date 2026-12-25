import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  CreditCard,
  FlaskConical,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/public/availability-badge";
import { OlfactoryNotesSection } from "@/components/public/olfactory-notes";
import { PriceDisplay } from "@/components/public/price-display";
import { ProductCard } from "@/components/public/product-card";
import { ProductGallery } from "@/components/public/product-gallery";
import { StickyMobileCta } from "@/components/public/sticky-mobile-cta";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_LABELS, GENDER_LABELS, formatARS } from "@/lib/format";
import {
  getAllPublicSlugs,
  getPublicCatalog,
  getPublicProductBySlug,
  getStoreConfig,
} from "@/lib/queries/public-catalog";
import { buildProductWhatsAppUrl, getProductCtaLabel } from "@/lib/whatsapp";
import type { PublicProduct } from "@/types/domain";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

interface PerfumePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = await getAllPublicSlugs();
  if (slugs.length === 0) {
    // Requerido por Next.js Cache Components para validar el shell cuando aún no hay perfumes publicados
    return [{ slug: "__placeholder__" }];
  }
  return slugs.map((slug) => ({ slug }));
}

function canExposePublicPrice(product: PublicProduct): boolean {
  return (
    product.precio_ars !== null &&
    (product.estado_disponibilidad === "en_stock" ||
      (product.estado_disponibilidad === "a_pedido" &&
        product.mostrar_precio_a_pedido))
  );
}

export async function generateMetadata({
  params,
}: PerfumePageProps): Promise<Metadata> {
  const { slug } = await params;
  const [product, config] = await Promise.all([
    getPublicProductBySlug(slug),
    getStoreConfig(),
  ]);

  if (!product) {
    return {
      title: "Fragancia no encontrada",
      robots: { index: false, follow: false },
    };
  }

  const specParts = [product.concentracion, `${product.ml} ml`]
    .filter(Boolean)
    .join(" ");
  const title = `${product.marca} ${product.nombre}${specParts ? ` ${specParts}` : ""}`;

  const priceSnippet = canExposePublicPrice(product)
    ? ` · ${formatARS(product.precio_ars)}`
    : product.estado_disponibilidad === "a_pedido"
      ? " · Por pedido (seña 50%)"
      : "";

  const description = product.descripcion
    ? `${product.descripcion.slice(0, 145)}${priceSnippet}`
    : `${title} (${GENDER_LABELS[product.genero]}) en ${config.nombre_tienda}${priceSnippet}.`;

  const canonicalPath = `/perfume/${product.slug}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${title} | ${config.nombre_tienda}`,
      description,
      url: canonicalPath,
      type: "website",
      // No definir openGraph.images aquí para que Next.js utilice opengraph-image.tsx automáticamente
    },
  };
}

function PerfumeDetailSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <Skeleton className="mb-6 h-4 w-56" />
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-6">
          <Skeleton className="aspect-[4/5] w-full rounded-2xl" />
        </div>
        <div className="space-y-4 lg:col-span-6">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-6 w-36 rounded-full" />
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-12 w-full rounded-lg" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function getRelatedProducts(
  current: PublicProduct,
  catalog: PublicProduct[],
): PublicProduct[] {
  return catalog
    .filter((item) => item.id !== current.id)
    .sort((a, b) => {
      const score = (item: PublicProduct) => {
        let s = 0;
        if (item.categoria === current.categoria) s += 3;
        if (item.genero === current.genero) s += 2;
        if (item.estado_disponibilidad === "en_stock") s += 1;
        return s;
      };
      return score(b) - score(a);
    })
    .slice(0, 4);
}

async function PerfumeDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [product, config, catalog] = await Promise.all([
    getPublicProductBySlug(slug),
    getStoreConfig(),
    getPublicCatalog(),
  ]);

  if (!product) {
    notFound();
  }

  const canonicalUrl = `${siteUrl}/perfume/${product.slug}`;
  const whatsappUrl = buildProductWhatsAppUrl(product, config, canonicalUrl);
  const ctaLabel = getProductCtaLabel(product.estado_disponibilidad);
  const exposePrice = canExposePublicPrice(product);

  const schemaAvailability =
    product.estado_disponibilidad === "en_stock"
      ? "https://schema.org/InStock"
      : product.estado_disponibilidad === "a_pedido"
        ? "https://schema.org/PreOrder"
        : "https://schema.org/OutOfStock";

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${product.marca} ${product.nombre}`,
    brand: {
      "@type": "Brand",
      name: product.marca,
    },
    description:
      product.descripcion ||
      `${product.marca} ${product.nombre} ${product.concentracion ?? ""} ${product.ml} ml`,
    sku: product.slug,
    category: CATEGORY_LABELS[product.categoria],
    image:
      product.imagenes.length > 0
        ? product.imagenes.map((img) => img.public_url)
        : undefined,
    offers: {
      "@type": "Offer",
      url: canonicalUrl,
      availability: schemaAvailability,
      ...(exposePrice && product.precio_ars !== null
        ? {
            priceCurrency: "ARS",
            price: product.precio_ars,
          }
        : {}),
    },
  };

  const relatedProducts = getRelatedProducts(product, catalog);
  const specParts = [
    product.concentracion,
    `${product.ml} ml`,
    GENDER_LABELS[product.genero],
  ].filter(Boolean);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />

      <div className="mx-auto max-w-7xl px-4 pt-6 pb-24 sm:px-6 sm:pt-8 md:pb-16">
        {/* Breadcrumb */}
        <nav
          aria-label="Ruta de navegación"
          className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link
            href="/#catalogo"
            className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Catálogo</span>
          </Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{CATEGORY_LABELS[product.categoria]}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="truncate font-medium text-foreground">
            {product.marca} {product.nombre}
          </span>
        </nav>

        {/* Ficha principal */}
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <ProductGallery
              images={product.imagenes}
              productName={product.nombre}
              brand={product.marca}
              isOutOfStock={product.estado_disponibilidad === "sin_stock"}
            />
          </div>

          <div className="space-y-6 lg:col-span-6">
            {/* Identidad + Categoría */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                  {product.marca}
                </span>
                <Badge variant="secondary" className="text-[11px]">
                  {CATEGORY_LABELS[product.categoria]}
                </Badge>
              </div>

              <h1 className="font-serif text-3xl font-semibold leading-[1.1] tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
                {product.nombre}
              </h1>

              <p className="text-sm text-muted-foreground">
                {specParts.join(" · ")}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <AvailabilityBadge status={product.estado_disponibilidad} />
                {product.tiene_muestra && (
                  <Badge variant="gold" className="gap-1.5">
                    <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Muestra disponible para probar personalmente</span>
                  </Badge>
                )}
              </div>
            </div>

            <Separator />

            {/* Precio + Medios de pago */}
            <PriceDisplay
              product={product}
              mediosPagoTexto={config.medios_pago_texto}
              showPaymentInfo={true}
              size="detail"
            />

            {/* CTA Principal WhatsApp */}
            <div className="space-y-3">
              <Button
                asChild
                size="lg"
                variant={
                  product.estado_disponibilidad === "en_stock"
                    ? "default"
                    : "dark"
                }
                className="h-12 w-full gap-2 text-sm sm:text-base"
              >
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{ctaLabel}</span>
                </a>
              </Button>

              <div className="grid gap-2 rounded-xl border border-border/70 bg-surface/55 p-3.5 text-xs text-muted-foreground sm:grid-cols-2">
                {product.tiene_muestra && (
                  <span className="inline-flex items-center gap-2 font-medium text-foreground sm:col-span-2">
                    <FlaskConical
                      className="h-4 w-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>
                      Tenemos muestra disponible para que lo huelas personalmente antes de encargarlo
                    </span>
                  </span>
                )}
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>Perfume 100% original sellado</span>
                </span>
                {config.zona_entrega_texto ? (
                  <span className="inline-flex items-center gap-2">
                    <MapPin
                      className="h-4 w-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>{config.zona_entrega_texto}</span>
                  </span>
                ) : (
                  config.medios_pago_texto && (
                    <span className="inline-flex items-center gap-2">
                      <CreditCard
                        className="h-4 w-4 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <span>{config.medios_pago_texto}</span>
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Descripción */}
            {product.descripcion && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Descripción
                </p>
                <p className="text-sm leading-relaxed text-foreground/90 sm:text-base">
                  {product.descripcion}
                </p>
              </div>
            )}

            {/* Notas Olfativas */}
            <OlfactoryNotesSection notes={product.notas_olfativas} />
          </div>
        </div>

        {/* Fragancias relacionadas */}
        {relatedProducts.length > 0 && (
          <section
            aria-label="Fragancias relacionadas"
            className="mt-14 border-t border-border/70 pt-10 sm:mt-16 sm:pt-12"
          >
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                  Curaduría relacionada
                </p>
                <h2 className="font-serif text-2xl font-semibold text-foreground sm:text-3xl">
                  También te puede interesar
                </h2>
              </div>
              <Link
                href="/#catalogo"
                className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground sm:text-sm"
              >
                Ver todo
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
              {relatedProducts.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  storeConfig={config}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      <StickyMobileCta
        product={product}
        config={config}
        canonicalUrl={canonicalUrl}
      />
    </>
  );
}

export default function PerfumePage({ params }: PerfumePageProps) {
  return (
    <Suspense fallback={<PerfumeDetailSkeleton />}>
      <PerfumeDetailContent params={params} />
    </Suspense>
  );
}
