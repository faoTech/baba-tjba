"use client";

import { DEFAULT_BANNER_MESSAGE } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toBlob, toPng } from "html-to-image";
import {
  Copy,
  Download,
  LoaderCircle,
  Share2,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { MatchBackLink } from "@/components/match-back-link";
import { BaviMatchup, isBaviMatchup } from "@/components/bavi/bavi-teams";
import { useMatchRealtime } from "@/hooks/use-match-realtime";
import { usePickingRedirect } from "@/hooks/use-picking-redirect";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { ApiError, apiSharePayload, apiUpdateMatch } from "@/lib/api";
import {
  canEditMatchDetails,
  matchReadonlyMessage,
} from "@/lib/match-status";

const BANNER_BG_SRC = "/banner-praia-piata-bg.jpg";

function dataUrlToBlob(dataUrl: string) {
  const [header, body] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] ?? "image/png";
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function imageToDataUrl(img: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || img.naturalWidth === 0 || img.naturalHeight === 0) {
    throw new Error("Foto do banner indisponível");
  }
  ctx.drawImage(img, 0, 0);
  return canvas.toDataURL("image/png");
}

async function waitForImages(node: HTMLElement) {
  const images = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    images.map(async (img) => {
      if (!img.complete || img.naturalWidth === 0) {
        await new Promise<void>((resolve, reject) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener(
            "error",
            () => reject(new Error("Falha ao carregar a foto do banner")),
            { once: true },
          );
        });
      }
      if (img.decode) await img.decode();
    }),
  );
}

async function withSnapshotImages<T>(
  node: HTMLElement,
  run: () => Promise<T>,
): Promise<T> {
  await waitForImages(node);
  const images = Array.from(node.querySelectorAll("img"));
  const previous = images.map((img) => img.getAttribute("src"));
  try {
    for (const img of images) {
      img.removeAttribute("srcset");
      img.src = imageToDataUrl(img);
    }
    return await run();
  } finally {
    images.forEach((img, index) => {
      const src = previous[index];
      if (src != null) img.setAttribute("src", src);
    });
  }
}

export default function BannerPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(DEFAULT_BANNER_MESSAGE);

  const shareQuery = useQuery({
    queryKey: ["share", matchId],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiSharePayload(accessToken!, matchId),
  });
  useMatchRealtime(matchId, ready && Boolean(accessToken));
  usePickingRedirect(matchId, shareQuery.data?.status);

  useEffect(() => {
    if (shareQuery.data?.bannerMessage) {
      setMessage(shareQuery.data.bannerMessage);
    }
  }, [shareQuery.data?.bannerMessage]);

  const saveMessage = useMutation({
    mutationFn: () =>
      apiUpdateMatch(accessToken!, matchId, { bannerMessage: message }),
    onSuccess: () => {
      toast.success("Mensagem do banner salva");
      void queryClient.invalidateQueries({ queryKey: ["share", matchId] });
      void queryClient.invalidateQueries({ queryKey: ["match", matchId] });
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao salvar a mensagem",
      ),
  });

  function bannerCapture() {
    const node = cardRef.current;
    if (!node) throw new Error("Banner indisponível");
    return {
      node,
      options: {
        cacheBust: true,
        includeQueryParams: true,
        fetchRequestInit: { cache: "reload" as RequestCache },
        pixelRatio: 2,
        width: node.offsetWidth,
        height: node.offsetHeight,
        // html-to-image copia margens computadas e desloca o card no PNG.
        style: { margin: "0", transform: "none" },
      },
    };
  }

  async function renderPng() {
    const { node, options } = bannerCapture();
    return withSnapshotImages(node, () => toPng(node, options));
  }

  async function downloadPng() {
    if (!shareQuery.data) return;
    setBusy(true);
    try {
      const dataUrl = await renderPng();
      const a = document.createElement("a");
      a.download = `baba-tjba-${matchId}.png`;
      a.href = dataUrl;
      a.click();
      toast.success("PNG baixado");
    } catch {
      toast.error("Falha ao gerar PNG");
    } finally {
      setBusy(false);
    }
  }

  async function copyText() {
    const text = shareQuery.data?.whatsappText;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Texto copiado — cole no WhatsApp");
    } catch {
      toast.error("Não foi possível copiar");
    }
  }

  async function shareWhatsApp() {
    if (!cardRef.current || !shareQuery.data) return;
    setBusy(true);
    try {
      if (
        isDiretoria &&
        canEditMatchDetails(shareQuery.data.status) &&
        message !== shareQuery.data.bannerMessage
      ) {
        await apiUpdateMatch(accessToken!, matchId, { bannerMessage: message });
        await queryClient.invalidateQueries({ queryKey: ["share", matchId] });
      }
      const text = shareQuery.data.whatsappText.includes(
        shareQuery.data.bannerMessage,
      )
        ? shareQuery.data.whatsappText.replace(
            shareQuery.data.bannerMessage,
            message,
          )
        : shareQuery.data.whatsappText;
      const { node, options } = bannerCapture();
      const blob =
        (await withSnapshotImages(node, () => toBlob(node, options))) ??
        dataUrlToBlob(await renderPng());
      const file = new File([blob], `baba-tjba-${matchId}.png`, {
        type: "image/png",
      });
      const payload = { files: [file], text, title: shareQuery.data.title };
      if (navigator.canShare?.(payload)) {
        await navigator.share(payload);
        toast.success("Banner pronto para enviar");
        return;
      }
      const a = document.createElement("a");
      a.download = file.name;
      a.href = URL.createObjectURL(blob);
      a.click();
      URL.revokeObjectURL(a.href);
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // O WhatsApp ainda abre com o texto na URL.
      }
      window.open(
        `https://api.whatsapp.com/send/?text=${encodeURIComponent(text)}`,
        "_blank",
        "noopener,noreferrer",
      );
      toast.success("PNG baixado e WhatsApp aberto");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Não foi possível compartilhar o banner");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const p = shareQuery.data;
  const bannerEditable = canEditMatchDetails(p?.status);
  const readonlyMessage = matchReadonlyMessage(p?.status);
  const starts = p ? new Date(p.startsAt) : null;
  const isBavi = isBaviMatchup(p?.blueTeamColor, p?.yellowTeamColor);
  const previewText = p
    ? p.whatsappText.replace(p.bannerMessage, message)
    : "";

  return (
    <AppShell>
      <MatchBackLink href={`/partidas/${matchId}`} label="Partida" />

      <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Banner WhatsApp
      </h1>
      {readonlyMessage && (
        <p className="mt-3 rounded-lg bg-baba-yellow/25 px-3 py-2 text-sm font-semibold text-baba-blue-deep">
          {readonlyMessage}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2 justify-end items-end">
        <button
          type="button"
          disabled={busy || !p}
          onClick={() => void shareWhatsApp()}
          title="Compartilhar no WhatsApp"
          aria-label="Compartilhar no WhatsApp"
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md bg-[#25D366] text-white disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
          ) : (
            <Share2 className="size-5" aria-hidden />
          )}
        </button>
        <button
          type="button"
          disabled={busy || !p}
          onClick={() => void downloadPng()}
          title="Baixar imagem"
          aria-label="Baixar imagem"
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md bg-[var(--baba-yellow)] text-[var(--baba-blue-deep)] disabled:opacity-50"
        >
          {busy ? (
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
          ) : (
            <Download className="size-5" aria-hidden />
          )}
        </button>
        <button
          type="button"
          disabled={!p}
          onClick={() => void copyText()}
          title="Copiar texto"
          aria-label="Copiar texto"
          className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md bg-[var(--baba-blue)] text-white disabled:opacity-50"
        >
          <Copy className="size-5" aria-hidden />
        </button>
      </div>

      {isDiretoria && (
        <label className="mt-4 block">
          <span className="text-sm font-extrabold text-baba-blue">
            Mensagem extra no banner
          </span>
          <textarea
            value={message}
            maxLength={500}
            disabled={!bannerEditable}
            onChange={(event) => setMessage(event.target.value)}
            className="mt-2 min-h-24 w-full rounded-md border-2 border-baba-blue/20 px-3 py-2 text-sm font-semibold disabled:opacity-60"
          />
          {bannerEditable ? (
            <button
              type="button"
              disabled={saveMessage.isPending || !p}
              onClick={() => saveMessage.mutate()}
              className="mt-2 min-h-11 cursor-pointer rounded-md bg-baba-blue px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
            >
              Salvar mensagem
            </button>
          ) : (
            <p className="mt-2 text-sm font-semibold text-muted-foreground">
              A mensagem do banner fica só para consulta depois da finalização.
            </p>
          )}
        </label>
      )}

      {p && starts && (
        <>
          <div className="mt-6 flex justify-center overflow-x-auto">
            <div
              ref={cardRef}
              className="relative w-[360px] max-w-full shrink-0 overflow-hidden rounded-xl border-4 border-[var(--baba-yellow)] text-white shadow-xl"
              style={{ minHeight: 640 }}
            >
              {/* img nativo entra no PNG; o Image do Next pode falhar na captura. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={BANNER_BG_SRC}
                alt=""
                className="absolute inset-0 h-full w-full object-cover object-[center_42%]"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#001a4d]/55 via-[#003a8c]/35 to-[#00122e]/80" />
              <div className="absolute inset-x-0 top-0 h-2 bg-[var(--baba-yellow)]" />
              <div className="relative flex flex-col items-center px-5 py-6 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo-baba-tjba.png"
                  alt="Logo"
                  width={100}
                  height={118}
                  className="mb-3 h-auto w-24 drop-shadow-lg"
                />
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[var(--baba-yellow)]">
                  Desde 1991 · Piatã
                </p>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-extrabold leading-tight drop-shadow">
                  {p.title}
                </h2>
                <p className="mt-3 rounded-md bg-[var(--baba-yellow)] px-3 py-1 text-sm font-extrabold text-[var(--baba-blue-deep)]">
                  {starts.toLocaleDateString("pt-BR", {
                    weekday: "long",
                    day: "2-digit",
                    month: "long",
                  })}
                </p>
                <p className="mt-2 text-lg font-extrabold">
                  Às{" "}
                  {starts.toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                <p className="mt-1 text-sm font-bold">{p.location}</p>
                {isBavi && (
                  <BaviMatchup
                    compact
                    className="mt-5 w-full"
                    left={{ club: p.blueTeamColor, detail: p.blueCaptainName }}
                    right={{
                      club: p.yellowTeamColor,
                      detail: p.yellowCaptainName,
                    }}
                  />
                )}
                {!isBavi && (p.blueCaptainName || p.yellowCaptainName) && (
                  <div className="mt-5 rounded-lg bg-black/35 px-3 py-2 text-left">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--baba-yellow)]">
                      Capitães
                    </p>
                    <p className="font-[family-name:var(--font-display)] text-lg font-extrabold">
                      {p.blueCaptainName ?? "—"} × {p.yellowCaptainName ?? "—"}
                    </p>
                  </div>
                )}
                {(p.refereeName || (p.goalkeepers ?? []).length > 0) && (
                  <div className="mt-4 w-full rounded-lg bg-black/35 px-3 py-2 text-left">
                    {p.refereeName && (
                      <p className="text-sm font-extrabold">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--baba-yellow)]">
                          Juiz{" "}
                        </span>
                        {p.refereeName}
                      </p>
                    )}
                    {(p.goalkeepers ?? []).length > 0 && (
                      <p className="mt-1 text-sm font-extrabold">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--baba-yellow)]">
                          Goleiros{" "}
                        </span>
                        {(p.goalkeepers ?? []).map((gk) => gk.name).join(" · ")}
                      </p>
                    )}
                  </div>
                )}
                {message.trim() && (
                  <p className="mt-5 w-full rounded-xl bg-[var(--baba-yellow)] px-3 py-3 text-sm font-extrabold leading-snug text-[var(--baba-blue-deep)]">
                    {message}
                  </p>
                )}
                <p className="mt-5 font-[family-name:var(--font-display)] text-lg font-extrabold text-[var(--baba-yellow)]">
                  {p.slogan}
                </p>
                <p className="mt-2 text-[10px] font-semibold text-white/80">
                  Baba Amigos do TJBA
                </p>
              </div>
            </div>
          </div>

          <section className="mt-6 rounded-xl bg-white p-4 ring-1 ring-[var(--baba-blue)]/15">
            <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
              Texto para WhatsApp
            </h2>
            <pre className="mt-2 whitespace-pre-wrap text-xs font-medium leading-relaxed text-[var(--baba-ink)]">
              {previewText}
            </pre>
          </section>
        </>
      )}
    </AppShell>
  );
}
