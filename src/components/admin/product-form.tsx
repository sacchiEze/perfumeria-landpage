"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  ImageManager,
  QueuedPhotoUploader,
  uploadSingleCompressedImage,
  type QueuedPhotoItem,
} from "@/components/admin/image-manager";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  createProductAction,
  deleteProductAction,
  updateProductAction,
} from "@/lib/actions/admin/product-actions";
import {
  AVAILABILITY_LABELS,
  CATEGORY_LABELS,
  CONCENTRATION_OPTIONS,
  GENDER_LABELS,
} from "@/lib/format";
import { buildPerfumeSlug } from "@/lib/slug";
import {
  AVAILABILITY_VALUES,
  CATEGORY_VALUES,
  GENDER_VALUES,
  productFormSchema,
  type AdminProduct,
  type AvailabilityStatus,
  type PerfumeCategory,
  type PerfumeGender,
  type ProductFormInput,
  type ProductImage,
} from "@/types/domain";

interface ProductFormProps {
  mode: "create" | "edit";
  product?: AdminProduct;
  initialTab?: "datos" | "fotos";
}

function parseNotesList(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function ProductForm({
  mode,
  product,
  initialTab = "datos",
}: ProductFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<"datos" | "fotos">(initialTab);
  const [uploadStatusText, setUploadStatusText] = useState<string | null>(null);

  const [marca, setMarca] = useState(product?.marca ?? "");
  const [nombre, setNombre] = useState(product?.nombre ?? "");
  const [concentracion, setConcentracion] = useState(product?.concentracion ?? "EDP");
  const [ml, setMl] = useState<string>(product?.ml ? String(product.ml) : "100");
  const [autoSlug, setAutoSlug] = useState(mode === "create");
  const [slug, setSlug] = useState(
    product?.slug ??
      buildPerfumeSlug({
        marca: "",
        nombre: "",
        concentracion: "EDP",
        ml: 100,
      }),
  );

  const [genero, setGenero] = useState<PerfumeGender>(product?.genero ?? "unisex");
  const [categoria, setCategoria] = useState<PerfumeCategory>(product?.categoria ?? "arabe");
  const [estado, setEstado] = useState<AvailabilityStatus>(
    product?.estado_disponibilidad ?? "en_stock",
  );

  const [precioArs, setPrecioArs] = useState<string>(
    product?.precio_ars !== null && product?.precio_ars !== undefined
      ? String(Math.round(product.precio_ars))
      : "",
  );
  const [precioAnteriorArs, setPrecioAnteriorArs] = useState<string>(
    product?.precio_anterior_ars !== null && product?.precio_anterior_ars !== undefined
      ? String(Math.round(product.precio_anterior_ars))
      : "",
  );
  const [mostrarPrecioAPedido, setMostrarPrecioAPedido] = useState(
    product?.mostrar_precio_a_pedido ?? false,
  );
  const [publicado, setPublicado] = useState(product?.publicado ?? false);
  const [destacado, setDestacado] = useState(product?.destacado ?? false);
  const [tieneMuestra, setTieneMuestra] = useState(product?.tiene_muestra ?? false);
  const [orden, setOrden] = useState<string>(
    product?.orden !== undefined ? String(product.orden) : "0",
  );

  const [descripcion, setDescripcion] = useState(product?.descripcion ?? "");
  const [salidaText, setSalidaText] = useState(
    product?.notas_olfativas.salida.join(", ") ?? "",
  );
  const [corazonText, setCorazonText] = useState(
    product?.notas_olfativas.corazon.join(", ") ?? "",
  );
  const [fondoText, setFondoText] = useState(
    product?.notas_olfativas.fondo.join(", ") ?? "",
  );

  const [queuedPhotos, setQueuedPhotos] = useState<QueuedPhotoItem[]>([]);
  const [savedImages, setSavedImages] = useState<ProductImage[]>(
    product?.imagenes ?? [],
  );
  const [formError, setFormError] = useState<string | null>(null);

  function syncSlugIfAuto(next: {
    marca: string;
    nombre: string;
    concentracion: string;
    ml: string;
  }) {
    if (!autoSlug) return;
    const numericMl = Number(next.ml);
    setSlug(
      buildPerfumeSlug({
        marca: next.marca,
        nombre: next.nombre,
        concentracion: next.concentracion || null,
        ml: Number.isFinite(numericMl) && numericMl > 0 ? numericMl : 100,
      }),
    );
  }

  function handleRegenerateSlug() {
    const numericMl = Number(ml);
    setSlug(
      buildPerfumeSlug({
        marca,
        nombre,
        concentracion: concentracion || null,
        ml: Number.isFinite(numericMl) && numericMl > 0 ? numericMl : 100,
      }),
    );
  }

  function buildPayload(): ProductFormInput {
    const parsedPrice = precioArs.trim() === "" ? null : Number(precioArs);
    const parsedOldPrice =
      precioAnteriorArs.trim() === "" ? null : Number(precioAnteriorArs);

    return {
      marca,
      nombre,
      slug,
      concentracion: concentracion.trim() ? concentracion.trim() : null,
      ml: Number(ml),
      genero,
      categoria,
      descripcion: descripcion.trim() ? descripcion.trim() : null,
      notas_olfativas: {
        salida: parseNotesList(salidaText),
        corazon: parseNotesList(corazonText),
        fondo: parseNotesList(fondoText),
      },
      precio_ars:
        parsedPrice !== null && Number.isFinite(parsedPrice) ? parsedPrice : null,
      precio_anterior_ars:
        parsedOldPrice !== null && Number.isFinite(parsedOldPrice)
          ? parsedOldPrice
          : null,
      mostrar_precio_a_pedido: mostrarPrecioAPedido,
      estado_disponibilidad: estado,
      publicado,
      destacado,
      tiene_muestra: tieneMuestra,
      orden: Number(orden) || 0,
    };
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const payload = buildPayload();
    const validation = productFormSchema.safeParse(payload);
    if (!validation.success) {
      const msg =
        validation.error.issues[0]?.message ?? "Revisá los campos del formulario.";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    startTransition(async () => {
      if (mode === "create") {
        const res = await createProductAction(validation.data);
        if (!res.ok) {
          setFormError(res.error);
          toast.error(res.error);
          return;
        }

        if (queuedPhotos.length > 0) {
          let uploadedCount = 0;
          for (let i = 0; i < queuedPhotos.length; i += 1) {
            setUploadStatusText(
              `Subiendo foto ${i + 1} de ${queuedPhotos.length}...`,
            );
            const uploadRes = await uploadSingleCompressedImage({
              productoId: res.id,
              compressed: queuedPhotos[i].compressed,
              altText: `${validation.data.marca} ${validation.data.nombre}`,
            });
            if (uploadRes.ok) {
              uploadedCount += 1;
            } else {
              toast.error(uploadRes.error);
            }
          }
          setUploadStatusText(null);
          toast.success(
            `Perfume creado con ${uploadedCount} ${uploadedCount === 1 ? "foto" : "fotos"}`,
          );
          router.push(`/admin/perfumes/${res.id}`);
          router.refresh();
          return;
        }

        toast.success("Perfume creado. Ahora podés sumar sus fotos.");
        router.push(`/admin/perfumes/${res.id}?tab=fotos`);
        router.refresh();
        return;
      }

      if (!product) return;

      const res = await updateProductAction(product.id, validation.data);
      if (!res.ok) {
        setFormError(res.error);
        toast.error(res.error);
        return;
      }

      setSlug(res.slug);
      toast.success("Cambios guardados");
      router.refresh();
    });
  }

  function handleDelete() {
    if (!product) return;
    startDeleteTransition(async () => {
      const res = await deleteProductAction(product.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Perfume eliminado");
      router.push("/admin");
      router.refresh();
    });
  }

  const salidaTags = parseNotesList(salidaText);
  const corazonTags = parseNotesList(corazonText);
  const fondoTags = parseNotesList(fondoText);

  const formContent = (
    <form onSubmit={handleSubmit} className="space-y-5">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      )}

      {/* Identidad y clasificación */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Datos principales</CardTitle>
          <CardDescription>
            Información visible en la tarjeta del catálogo y ficha del perfume.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="marca">Marca</Label>
              <Input
                id="marca"
                value={marca}
                onChange={(e) => {
                  const val = e.target.value;
                  setMarca(val);
                  syncSlugIfAuto({ marca: val, nombre, concentracion, ml });
                }}
                placeholder="Ej: Lattafa, Dior, Xerjoff"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="nombre">Nombre del perfume</Label>
              <Input
                id="nombre"
                value={nombre}
                onChange={(e) => {
                  const val = e.target.value;
                  setNombre(val);
                  syncSlugIfAuto({ marca, nombre: val, concentracion, ml });
                }}
                placeholder="Ej: Khamrah"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="concentracion">Concentración</Label>
              <Input
                id="concentracion"
                value={concentracion}
                onChange={(e) => {
                  const val = e.target.value;
                  setConcentracion(val);
                  syncSlugIfAuto({ marca, nombre, concentracion: val, ml });
                }}
                placeholder="EDP"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {CONCENTRATION_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setConcentracion(opt);
                      syncSlugIfAuto({ marca, nombre, concentracion: opt, ml });
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      concentracion === opt
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface/60 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ml">Contenido (ml)</Label>
              <Input
                id="ml"
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                value={ml}
                onChange={(e) => {
                  const val = e.target.value;
                  setMl(val);
                  syncSlugIfAuto({ marca, nombre, concentracion, ml: val });
                }}
                required
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Categoría</Label>
              <Select
                value={categoria}
                onValueChange={(v) => setCategoria(v as PerfumeCategory)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORY_VALUES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Género</Label>
              <Select
                value={genero}
                onValueChange={(v) => setGenero(v as PerfumeGender)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GENDER_VALUES.map((gen) => (
                    <SelectItem key={gen} value={gen}>
                      {GENDER_LABELS[gen]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Slug */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="slug">URL amigable (slug)</Label>
              <button
                type="button"
                onClick={handleRegenerateSlug}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Regenerar desde título
              </button>
            </div>
            <Input
              id="slug"
              value={slug}
              onChange={(e) => {
                setAutoSlug(false);
                setSlug(e.target.value.toLowerCase());
              }}
              placeholder="lattafa-khamrah-edp-100ml"
              required
              className="font-mono text-xs"
            />
            <p className="text-[11px] text-muted-foreground">
              Link público: <span className="font-mono">/perfume/{slug || "..."}</span>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Precio, stock y publicación */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Precio y disponibilidad</CardTitle>
          <CardDescription>
            Controlá el precio en pesos argentinos y las reglas de visibilidad.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Disponibilidad</Label>
            <Select
              value={estado}
              onValueChange={(v) => setEstado(v as AvailabilityStatus)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABILITY_VALUES.map((val) => (
                  <SelectItem key={val} value={val}>
                    {AVAILABILITY_LABELS[val]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="precio_ars">Precio actual (ARS)</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  $
                </span>
                <Input
                  id="precio_ars"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step="1"
                  value={precioArs}
                  onChange={(e) => setPrecioArs(e.target.value)}
                  placeholder="Ej: 68000"
                  className="pl-7 tabular-nums"
                />
              </div>
              {publicado && estado === "en_stock" && !precioArs.trim() && (
                <p className="text-[11px] text-destructive">
                  Obligatorio cuando está publicado con entrega inmediata.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="precio_anterior_ars">Precio anterior tachado (opcional)</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  $
                </span>
                <Input
                  id="precio_anterior_ars"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step="1"
                  value={precioAnteriorArs}
                  onChange={(e) => setPrecioAnteriorArs(e.target.value)}
                  placeholder="Ej: 79000"
                  className="pl-7 tabular-nums"
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Si es mayor al precio actual, muestra etiqueta de descuento automática.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface/40 p-3 cursor-pointer">
              <div className="space-y-0.5">
                <span className="text-sm font-medium text-foreground">
                  Publicado en tienda
                </span>
                <p className="text-xs text-muted-foreground">
                  Visible para clientes en el catálogo público.
                </p>
              </div>
              <Switch checked={publicado} onCheckedChange={setPublicado} />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface/40 p-3 cursor-pointer">
              <div className="space-y-0.5">
                <span className="text-sm font-medium text-foreground">
                  Destacado
                </span>
                <p className="text-xs text-muted-foreground">
                  Aparece primero en la vidriera principal.
                </p>
              </div>
              <Switch checked={destacado} onCheckedChange={setDestacado} />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-accent/40 bg-[#FAF3E8]/55 p-3 cursor-pointer">
              <div className="space-y-0.5">
                <span className="text-sm font-medium text-foreground">
                  Muestra disponible para probar
                </span>
                <p className="text-xs text-muted-foreground">
                  Muestra un aviso en la tienda indicando que se puede oler personalmente.
                </p>
              </div>
              <Switch checked={tieneMuestra} onCheckedChange={setTieneMuestra} />
            </label>

            <label
              className={`flex items-center justify-between gap-3 rounded-xl border p-3 cursor-pointer ${
                estado === "a_pedido"
                  ? "border-accent/40 bg-[#FBF3E8]/50"
                  : "border-border bg-surface/40"
              }`}
            >
              <div className="space-y-0.5">
                <span className="text-sm font-medium text-foreground">
                  Mostrar precio si es a pedido
                </span>
                <p className="text-xs text-muted-foreground">
                  Si está desactivado, muestra &ldquo;Consultar por WhatsApp&rdquo;.
                </p>
              </div>
              <Switch
                checked={mostrarPrecioAPedido}
                onCheckedChange={setMostrarPrecioAPedido}
              />
            </label>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface/40 p-3">
              <div className="space-y-0.5">
                <Label htmlFor="orden" className="text-foreground normal-case tracking-normal text-sm font-medium">
                  Orden manual
                </Label>
                <p className="text-xs text-muted-foreground">
                  Menor número aparece más arriba.
                </p>
              </div>
              <Input
                id="orden"
                type="number"
                inputMode="numeric"
                min={0}
                max={9999}
                value={orden}
                onChange={(e) => setOrden(e.target.value)}
                className="w-20 text-center tabular-nums"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Descripción y notas olfativas */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Descripción y pirámide olfativa</CardTitle>
          <CardDescription>
            Separá las notas por coma para mostrarlas ordenadas en la ficha.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="descripcion">Descripción</Label>
            <Textarea
              id="descripcion"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Contá la sensación de la fragancia, proyección y ocasiones ideales..."
              rows={3}
            />
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="notas_salida">Notas de salida</Label>
              <Input
                id="notas_salida"
                value={salidaText}
                onChange={(e) => setSalidaText(e.target.value)}
                placeholder="Canela, Nuez moscada, Bergamota"
              />
              {salidaTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {salidaTags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notas_corazon">Notas de corazón</Label>
              <Input
                id="notas_corazon"
                value={corazonText}
                onChange={(e) => setCorazonText(e.target.value)}
                placeholder="Dátiles, Praliné, Nardos"
              />
              {corazonTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {corazonTags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notas_fondo">Notas de fondo</Label>
              <Input
                id="notas_fondo"
                value={fondoText}
                onChange={(e) => setFondoText(e.target.value)}
                placeholder="Vainilla, Haba tonka, Madera de ámbar"
              />
              {fondoTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {fondoTags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* En modo creación, uploader en cola opcional */}
      {mode === "create" && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Imágenes</CardTitle>
            <CardDescription>
              Podés cargar las fotos ahora o después de crear la ficha.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <QueuedPhotoUploader
              items={queuedPhotos}
              onChange={setQueuedPhotos}
              disabled={isPending}
            />
          </CardContent>
        </Card>
      )}

      {/* Barra de guardado */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between pt-2">
        {mode === "edit" && product ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                disabled={isPending || isDeleting}
              >
                <Trash2 className="h-4 w-4" />
                Eliminar perfume
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>¿Eliminar {product.marca} {product.nombre}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Esta acción elimina permanentemente el perfume y todas sus fotos almacenadas.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete}>
                  {isDeleting ? "Eliminando..." : "Sí, eliminar"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <div />
        )}

        <Button
          type="submit"
          size="lg"
          disabled={isPending || isDeleting}
          className="w-full sm:w-auto min-w-[200px]"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {uploadStatusText ?? "Guardando..."}
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              {mode === "create" ? "Crear perfume" : "Guardar cambios"}
            </>
          )}
        </Button>
      </div>
    </form>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver al catálogo
          </Link>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
            {mode === "create"
              ? "Nuevo perfume"
              : `${product?.marca ?? ""} ${product?.nombre ?? ""}`.trim()}
          </h1>
        </div>

        {mode === "edit" && product && (
          <div className="flex items-center gap-2">
            {publicado && (
              <Button variant="outline" size="sm" asChild>
                <Link
                  href={`/perfume/${slug || product.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ver en tienda
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>

      {mode === "edit" && product ? (
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "datos" | "fotos")}
          className="space-y-4"
        >
          <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-grid">
            <TabsTrigger value="datos">Datos y precios</TabsTrigger>
            <TabsTrigger value="fotos">
              Fotos ({savedImages.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="datos">{formContent}</TabsContent>

          <TabsContent value="fotos">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Galería de imágenes</CardTitle>
                <CardDescription>
                  Elegí la foto de portada y ordená la galería con las flechas.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ImageManager
                  productoId={product.id}
                  productLabel={`${marca || product.marca} ${nombre || product.nombre}`.trim()}
                  marca={marca || product.marca}
                  nombre={nombre || product.nombre}
                  initialImages={savedImages}
                  onImagesChanged={setSavedImages}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      ) : (
        formContent
      )}
    </div>
  );
}
