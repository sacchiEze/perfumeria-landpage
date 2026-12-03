import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth-guard";

const USER_AGENT_NAVEGADOR =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";

const TIENDAS_SHOPIFY = [
  "https://tripletraders.com",
  "https://lattafa-usa.com",
  "https://intenseoud.com",
  "https://perfumeoriental.com",
];

const CDNS_CONFIABLES = [
  "fimgs.net",
  "cdn.shopify.com",
  "fragrantica.com",
  "sephora.com",
  "notino",
  "douglas",
  "fragranza",
  "jomashop",
  "fragrancenet",
  "parfumo",
];

function limpiarTerminoBusqueda(texto: string): string {
  return texto
    .replace(/\b(EDP|EDT|EDC|PARFUM|EXTRAIT|EAU DE PARFUM|EAU DE TOILETTE|COLOGNE|INTENSE|ELIXIR)\b/gi, "")
    .replace(/\b\d+\s*ml\b/gi, "")
    .replace(/[^\p{L}\p{N}\s'-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function verificarImagenExiste(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      headers: {
        "User-Agent": USER_AGENT_NAVEGADOR,
        Accept: "image/*,*/*;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return false;
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    return ct === "" || ct.startsWith("image/") || ct.includes("octet-stream");
  } catch {
    return false;
  }
}

async function buscarEnFragranticaViaBing(query: string): Promise<string | null> {
  try {
    const searchUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(
      `site:fragrantica.com ${query}`,
    )}&first=1`;
    const res = await fetch(searchUrl, {
      headers: {
        "User-Agent": USER_AGENT_NAVEGADOR,
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;
    const html = await res.text();

    // Extraer IDs de fimgs.net o URLs de perfume de Fragrantica
    const idMatches = new Set<string>();
    const fimgsRegex = /fimgs\.net\/mdimg\/perfume\/(?:375x500|o)\.(\d+)\.jpg/gi;
    for (const match of html.matchAll(fimgsRegex)) {
      if (match[1]) idMatches.add(match[1]);
    }
    const pageRegex = /fragrantica\.com\/perfume\/[^"'\s<>]+?-(\d+)\.html/gi;
    for (const match of html.matchAll(pageRegex)) {
      if (match[1]) idMatches.add(match[1]);
    }

    for (const id of Array.from(idMatches).slice(0, 4)) {
      const candidate = `https://fimgs.net/mdimg/perfume/375x500.${id}.jpg`;
      if (await verificarImagenExiste(candidate)) {
        return candidate;
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function buscarEnShopify(query: string): Promise<string | null> {
  for (const baseUrl of TIENDAS_SHOPIFY) {
    try {
      const suggestUrl = `${baseUrl}/search/suggest.json?q=${encodeURIComponent(
        query,
      )}&resources[type]=product&resources[limit]=3`;
      const res = await fetch(suggestUrl, {
        headers: {
          "User-Agent": USER_AGENT_NAVEGADOR,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;

      const data = (await res.json()) as {
        resources?: {
          results?: {
            products?: Array<{
              image?: string | null;
              featured_image?: { url?: string | null } | null;
            }>;
          };
        };
      };

      const products = data?.resources?.results?.products ?? [];
      for (const product of products) {
        const rawUrl = product.featured_image?.url ?? product.image;
        if (!rawUrl) continue;
        const normalizedUrl = rawUrl.startsWith("//")
          ? `https:${rawUrl}`
          : rawUrl;
        if (await verificarImagenExiste(normalizedUrl)) {
          return normalizedUrl;
        }
      }
    } catch {
      continue;
    }
  }
  return null;
}

async function buscarEnBingGeneral(query: string): Promise<string | null> {
  try {
    const searchUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(
      `${query} perfume bottle`,
    )}&first=1`;
    const res = await fetch(searchUrl, {
      headers: {
        "User-Agent": USER_AGENT_NAVEGADOR,
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;
    const html = await res.text();

    const murlRegex = /murl&quot;:&quot;(https?:\/\/[^&"]+)&quot;/gi;
    const candidates: string[] = [];
    for (const match of html.matchAll(murlRegex)) {
      const raw = match[1]
        .replace(/\\u002f/gi, "/")
        .replace(/\\\//g, "/");
      if (raw.startsWith("http")) {
        candidates.push(raw);
      }
    }

    // Priorizar CDNs confiables
    candidates.sort((a, b) => {
      const aScore = CDNS_CONFIABLES.some((cdn) => a.toLowerCase().includes(cdn)) ? 1 : 0;
      const bScore = CDNS_CONFIABLES.some((cdn) => b.toLowerCase().includes(cdn)) ? 1 : 0;
      return bScore - aScore;
    });

    for (const candidate of candidates.slice(0, 6)) {
      if (await verificarImagenExiste(candidate)) {
        return candidate;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json(
      { error: "No autorizado. Iniciá sesión nuevamente." },
      { status: 401 },
    );
  }

  let body: { marca?: string; nombre?: string };
  try {
    body = (await request.json()) as { marca?: string; nombre?: string };
  } catch {
    return NextResponse.json(
      { error: "Cuerpo de solicitud inválido." },
      { status: 400 },
    );
  }

  const marca = limpiarTerminoBusqueda(body.marca ?? "");
  const nombre = limpiarTerminoBusqueda(body.nombre ?? "");
  const query = `${marca} ${nombre}`.trim();

  if (!query) {
    return NextResponse.json(
      { error: "Ingresá al menos la marca o el nombre del perfume para buscar." },
      { status: 400 },
    );
  }

  // 1. Fragrantica vía Bing
  const fromFragrantica = await buscarEnFragranticaViaBing(query);
  if (fromFragrantica) {
    return NextResponse.json({
      url: fromFragrantica,
      fuente: "Fragrantica",
    });
  }

  // 2. Perfumerías Shopify públicas
  const fromShopify = await buscarEnShopify(query);
  if (fromShopify) {
    return NextResponse.json({
      url: fromShopify,
      fuente: "Catálogo perfumería",
    });
  }

  // 3. Bing Image Search general
  const fromBing = await buscarEnBingGeneral(query);
  if (fromBing) {
    return NextResponse.json({
      url: fromBing,
      fuente: "Búsqueda web",
    });
  }

  return NextResponse.json(
    {
      error: `No encontramos automáticamente una foto verificada para "${query}". Probá subirla o pegar el link manualmente.`,
    },
    { status: 404 },
  );
}
