import type { Metadata } from "next";
import { AnnouncementBar } from "@/components/public/announcement-bar";
import { PublicFooter } from "@/components/public/public-footer";
import { PublicHeader } from "@/components/public/public-header";
import { getStoreConfig } from "@/lib/queries/public-catalog";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getStoreConfig();

  return {
    title: {
      default: `${config.nombre_tienda} | Perfumes Importados, Árabes y Nicho`,
      template: `%s | ${config.nombre_tienda}`,
    },
    description:
      config.hero_subtitulo ||
      "Catálogo de perfumería boutique con precios en pesos argentinos. Fragancias árabes, de diseñador y nicho con entrega inmediata y por encargo.",
    openGraph: {
      type: "website",
      locale: "es_AR",
      siteName: config.nombre_tienda,
    },
  };
}

export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const config = await getStoreConfig();

  return (
    <div className="flex min-h-screen flex-col">
      <AnnouncementBar config={config} />
      <PublicHeader config={config} />
      <main className="flex-1">{children}</main>
      <PublicFooter config={config} />
    </div>
  );
}
