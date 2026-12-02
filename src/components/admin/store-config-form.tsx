"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  HardDrive,
  Loader2,
  MessageCircle,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  cleanupOrphanStorageAction,
  getStorageUsageAction,
  updateStoreConfigAction,
  type StorageUsageSummary,
} from "@/lib/actions/admin/store-config-actions";
import { buildWhatsAppUrl, sanitizeWhatsAppNumber } from "@/lib/whatsapp";
import {
  storeConfigSchema,
  type HowToBuyItem,
  type StoreConfig,
  type StoreConfigInput,
} from "@/types/domain";

interface StoreConfigFormProps {
  initialConfig: StoreConfig;
  initialStorage: StorageUsageSummary;
}

export function StoreConfigForm({
  initialConfig,
  initialStorage,
}: StoreConfigFormProps) {
  const router = useRouter();
  const [isSaving, startSaveTransition] = useTransition();
  const [isCleaning, startCleanTransition] = useTransition();

  const [nombreTienda, setNombreTienda] = useState(initialConfig.nombre_tienda);
  const [whatsappNumero, setWhatsappNumero] = useState(
    initialConfig.whatsapp_numero,
  );
  const [mensajeWhatsappGeneral, setMensajeWhatsappGeneral] = useState(
    initialConfig.mensaje_whatsapp_general,
  );
  const [instagramHandle, setInstagramHandle] = useState(
    initialConfig.instagram_handle ?? "",
  );
  const [instagramUrl, setInstagramUrl] = useState(
    initialConfig.instagram_url ?? "",
  );

  const [anuncioActivo, setAnuncioActivo] = useState(initialConfig.anuncio_activo);
  const [anuncioSuperior, setAnuncioSuperior] = useState(
    initialConfig.anuncio_superior ?? "",
  );

  const [heroBadge, setHeroBadge] = useState(initialConfig.hero_badge ?? "");
  const [heroTitulo, setHeroTitulo] = useState(initialConfig.hero_titulo);
  const [heroSubtitulo, setHeroSubtitulo] = useState(
    initialConfig.hero_subtitulo ?? "",
  );
  const [heroCtaTexto, setHeroCtaTexto] = useState(initialConfig.hero_cta_texto);

  const [mediosPagoTexto, setMediosPagoTexto] = useState(
    initialConfig.medios_pago_texto ?? "",
  );
  const [zonaEntregaTexto, setZonaEntregaTexto] = useState(
    initialConfig.zona_entrega_texto ?? "",
  );

  const [comoComprarItems, setComoComprarItems] = useState<HowToBuyItem[]>(
    initialConfig.como_comprar_items,
  );

  const [storageUsage, setStorageUsage] =
    useState<StorageUsageSummary>(initialStorage);
  const [lastCleanupNote, setLastCleanupNote] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const sanitizedWa = sanitizeWhatsAppNumber(whatsappNumero);
  const waPreviewHref = sanitizedWa
    ? buildWhatsAppUrl(sanitizedWa, mensajeWhatsappGeneral || "Hola!")
    : null;

  function addGoCuotasInOneClick() {
    if (mediosPagoTexto.toLowerCase().includes("gocuotas")) {
      toast.info("GoCuotas ya figura en los medios de pago.");
      return;
    }
    const base = mediosPagoTexto.trim();
    const next = base
      ? `${base} · GoCuotas (cuotas sin tarjeta de crédito)`
      : "Efectivo · Transferencia · Mercado Pago · GoCuotas";
    setMediosPagoTexto(next);
    toast.success("GoCuotas agregado al texto de medios de pago");
  }

  function updateStep(index: number, field: keyof HowToBuyItem, value: string) {
    setComoComprarItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  }

  function moveStep(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= comoComprarItems.length) return;
    const copy = [...comoComprarItems];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setComoComprarItems(copy);
  }

  function addStep() {
    if (comoComprarItems.length >= 5) return;
    setComoComprarItems((prev) => [
      ...prev,
      {
        titulo: `${prev.length + 1}. Nuevo paso`,
        descripcion: "",
      },
    ]);
  }

  function removeStep(index: number) {
    if (comoComprarItems.length <= 1) return;
    setComoComprarItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const payload: StoreConfigInput = {
      nombre_tienda: nombreTienda,
      whatsapp_numero: sanitizedWa,
      instagram_handle: instagramHandle.trim() || null,
      instagram_url: instagramUrl.trim() || "",
      anuncio_activo: anuncioActivo,
      anuncio_superior: anuncioSuperior.trim() || null,
      hero_badge: heroBadge.trim() || null,
      hero_titulo: heroTitulo,
      hero_subtitulo: heroSubtitulo.trim() || null,
      hero_cta_texto: heroCtaTexto,
      medios_pago_texto: mediosPagoTexto.trim(),
      zona_entrega_texto: zonaEntregaTexto.trim(),
      como_comprar_items: comoComprarItems,
      mensaje_whatsapp_general: mensajeWhatsappGeneral,
    };

    const parsed = storeConfigSchema.safeParse(payload);
    if (!parsed.success) {
      const msg =
        parsed.error.issues[0]?.message ?? "Revisá los campos de configuración.";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    startSaveTransition(async () => {
      const res = await updateStoreConfigAction(parsed.data);
      if (!res.ok) {
        setFormError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Configuración guardada y tienda actualizada");
      router.refresh();
    });
  }

  function handleCleanupOrphans() {
    startCleanTransition(async () => {
      const res = await cleanupOrphanStorageAction();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      const note =
        res.deletedCount === 0
          ? `Se revisaron ${res.scannedCount} archivos: no había huérfanos (+24h).`
          : `Se eliminaron ${res.deletedCount} archivos huérfanos (de ${res.scannedCount} revisados).`;
      setLastCleanupNote(note);
      const refreshed = await getStorageUsageAction();
      setStorageUsage(refreshed);
      toast.success(note);
      router.refresh();
    });
  }

  const usedPercent = Math.min(
    100,
    Math.round((storageUsage.totalMB / storageUsage.limitMB) * 1000) / 10,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground">
          Configuración de tienda
        </h1>
        <p className="text-sm text-muted-foreground">
          Actualizá WhatsApp, textos de portada, medios de pago y pasos de compra en tiempo real.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {formError}
          </div>
        )}

        {/* Contacto y Redes */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Identidad y WhatsApp</CardTitle>
            <CardDescription>
              Todos los botones de compra del catálogo redirigen a este número.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="nombre_tienda">Nombre de la tienda</Label>
              <Input
                id="nombre_tienda"
                value={nombreTienda}
                onChange={(e) => setNombreTienda(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="whatsapp_numero">
                Número de WhatsApp (código país sin +)
              </Label>
              <Input
                id="whatsapp_numero"
                type="tel"
                inputMode="numeric"
                value={whatsappNumero}
                onChange={(e) => setWhatsappNumero(e.target.value)}
                placeholder="5491123456789"
                required
                className="font-mono"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface/70 px-3 py-2 text-xs">
                <span className="text-muted-foreground font-mono truncate">
                  Preview:{" "}
                  <strong className="text-foreground">
                    wa.me/{sanitizedWa || "..."}
                  </strong>
                </span>
                {waPreviewHref && (
                  <a
                    href={waPreviewHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Probar link
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mensaje_whatsapp_general">
                Mensaje prearmado de consulta general
              </Label>
              <Textarea
                id="mensaje_whatsapp_general"
                value={mensajeWhatsappGeneral}
                onChange={(e) => setMensajeWhatsappGeneral(e.target.value)}
                rows={2}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="instagram_handle">Instagram (usuario)</Label>
                <Input
                  id="instagram_handle"
                  value={instagramHandle}
                  onChange={(e) => setInstagramHandle(e.target.value)}
                  placeholder="@maisonparfum"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="instagram_url">Link de Instagram</Label>
                <Input
                  id="instagram_url"
                  type="url"
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/tu_tienda"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Portada y Anuncio */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Anuncio superior y Hero</CardTitle>
            <CardDescription>
              Lo primero que ven tus clientes al ingresar desde Instagram o Google.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface/40 p-3 cursor-pointer">
              <div className="space-y-0.5">
                <span className="text-sm font-medium text-foreground">
                  Mostrar barra de anuncio superior
                </span>
                <p className="text-xs text-muted-foreground">
                  Banner fino arriba de la navegación principal.
                </p>
              </div>
              <Switch
                checked={anuncioActivo}
                onCheckedChange={setAnuncioActivo}
              />
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="anuncio_superior">Texto del anuncio superior</Label>
              <Input
                id="anuncio_superior"
                value={anuncioSuperior}
                onChange={(e) => setAnuncioSuperior(e.target.value)}
                placeholder="Perfumes 100% originales · Entrega inmediata y encargos exclusivos"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="hero_badge">Etiqueta superior (Badge)</Label>
                <Input
                  id="hero_badge"
                  value={heroBadge}
                  onChange={(e) => setHeroBadge(e.target.value)}
                  placeholder="Curaduría de Fragancias"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="hero_cta_texto">Texto del botón principal</Label>
                <Input
                  id="hero_cta_texto"
                  value={heroCtaTexto}
                  onChange={(e) => setHeroCtaTexto(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hero_titulo">Título principal (Hero)</Label>
              <Input
                id="hero_titulo"
                value={heroTitulo}
                onChange={(e) => setHeroTitulo(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="hero_subtitulo">Subtítulo (Hero)</Label>
              <Textarea
                id="hero_subtitulo"
                value={heroSubtitulo}
                onChange={(e) => setHeroSubtitulo(e.target.value)}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Medios de pago y entrega */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Medios de pago y entregas</CardTitle>
            <CardDescription>
              Texto global visible en la portada y dentro de cada ficha de perfume.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="medios_pago_texto">Medios de pago aceptados</Label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addGoCuotasInOneClick}
                  className="h-7 px-2.5 text-xs"
                >
                  <Sparkles className="h-3 w-3 text-accent" />
                  + Agregar GoCuotas en 1 clic
                </Button>
              </div>
              <Textarea
                id="medios_pago_texto"
                value={mediosPagoTexto}
                onChange={(e) => setMediosPagoTexto(e.target.value)}
                placeholder="Efectivo · Transferencia · Mercado Pago · Consultá cuotas"
                rows={2}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="zona_entrega_texto">Zona de entrega y envíos</Label>
              <Textarea
                id="zona_entrega_texto"
                value={zonaEntregaTexto}
                onChange={(e) => setZonaEntregaTexto(e.target.value)}
                placeholder="Retiro coordinado en zona y envíos a todo el país"
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        {/* Pasos de Cómo comprar */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Sección &ldquo;Cómo comprar&rdquo;</CardTitle>
                <CardDescription>
                  Entre 1 y 5 pasos claros para que el cliente entienda stock, seña y envíos.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addStep}
                disabled={comoComprarItems.length >= 5}
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar paso
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {comoComprarItems.map((item, index) => (
              <div
                key={index}
                className="rounded-xl border border-border bg-surface/40 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Paso {index + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={index === 0}
                      onClick={() => moveStep(index, -1)}
                      aria-label="Subir paso"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={index === comoComprarItems.length - 1}
                      onClick={() => moveStep(index, 1)}
                      aria-label="Bajar paso"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      disabled={comoComprarItems.length <= 1}
                      onClick={() => removeStep(index)}
                      aria-label="Eliminar paso"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <Input
                  value={item.titulo}
                  onChange={(e) => updateStep(index, "titulo", e.target.value)}
                  placeholder="Título del paso"
                  required
                />
                <Textarea
                  value={item.descripcion}
                  onChange={(e) => updateStep(index, "descripcion", e.target.value)}
                  placeholder="Descripción breve y clara"
                  rows={2}
                  required
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            size="lg"
            disabled={isSaving}
            className="w-full sm:w-auto min-w-[220px]"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Guardando configuración...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Guardar configuración
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Monitor de Storage Free */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-surface text-foreground border border-border">
              <HardDrive className="h-4 w-4" />
            </div>
            <div>
              <CardTitle className="text-base">Uso de Supabase Storage (Plan Free)</CardTitle>
              <CardDescription>
                Límite gratuito de 1 GB (1024 MB). Todas las fotos se guardan optimizadas en WebP.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-foreground tabular-nums">
                {storageUsage.totalMB} MB usados de {storageUsage.limitMB} MB
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {usedPercent}% · {storageUsage.imageCount}{" "}
                {storageUsage.imageCount === 1 ? "foto" : "fotos"}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface border border-border/60">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${Math.max(usedPercent, storageUsage.imageCount > 0 ? 1.5 : 0)}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-1">
            <p className="text-xs text-muted-foreground">
              {lastCleanupNote ??
                "Eliminá archivos en el bucket que no correspondan a ningún perfume y tengan más de 24 horas."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCleanupOrphans}
              disabled={isCleaning}
              className="shrink-0"
            >
              {isCleaning ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Limpiando...
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  Limpiar huérfanos (+24h)
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
