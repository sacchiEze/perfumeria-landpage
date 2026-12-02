import type { Metadata } from "next";
import { CatalogExplorer } from "@/components/public/catalog-explorer";
import { ContactSection } from "@/components/public/contact-section";
import { HeroBoutique } from "@/components/public/hero-boutique";
import { HowToBuySection } from "@/components/public/how-to-buy-section";
import {
  getPublicCatalog,
  getStoreConfig,
} from "@/lib/queries/public-catalog";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStoreConfig();

  return {
    title: `${config.nombre_tienda} | Perfumes Importados, Árabes y Nicho`,
    description:
      config.hero_subtitulo ||
      "Catálogo curado de perfumes importados en pesos argentinos. Entrega inmediata y encargos directos por WhatsApp.",
    alternates: {
      canonical: "/",
    },
    openGraph: {
      title: `${config.nombre_tienda} | Perfumería Boutique`,
      description:
        config.hero_subtitulo ||
        "Fragancias árabes, de diseñador y nicho 100% originales con precios en ARS.",
      url: "/",
      type: "website",
    },
  };
}

export default async function HomePage() {
  const [config, products] = await Promise.all([
    getStoreConfig(),
    getPublicCatalog(),
  ]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: config.nombre_tienda,
    url: siteUrl,
    description: config.hero_subtitulo ?? undefined,
    sameAs: config.instagram_url ? [config.instagram_url] : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HeroBoutique config={config} />
      <CatalogExplorer products={products} storeConfig={config} />
      <HowToBuySection config={config} />
      <ContactSection config={config} />
    </>
  );
}
