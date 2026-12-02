export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

export function buildPerfumeSlug(input: {
  marca: string;
  nombre: string;
  concentracion?: string | null;
  ml: number;
}): string {
  const parts = [
    input.marca,
    input.nombre,
    input.concentracion ?? "",
    input.ml > 0 ? `${input.ml}ml` : "",
  ].filter(Boolean);

  const raw = slugify(parts.join(" "));
  return raw.slice(0, 130).replace(/-+$/, "") || "perfume";
}
