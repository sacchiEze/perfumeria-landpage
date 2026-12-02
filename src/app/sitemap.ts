import type { MetadataRoute } from "next";
import {
  getAllPublicSlugs,
  getStoreConfig,
} from "@/lib/queries/public-catalog";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [slugs, config] = await Promise.all([
    getAllPublicSlugs(),
    getStoreConfig(),
  ]);

  const lastModified = config.updated_at || "2026-01-01T00:00:00.000Z";

  const productEntries: MetadataRoute.Sitemap = slugs.map((slug) => ({
    url: `${siteUrl}/perfume/${slug}`,
    lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    {
      url: siteUrl,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    ...productEntries,
  ];
}
