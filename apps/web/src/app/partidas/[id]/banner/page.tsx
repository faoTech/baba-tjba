"use client";

import { useQuery } from "@tanstack/react-query";
import { toPng } from "html-to-image";
import { ChevronLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { BaviMatchup, isBaviMatchup } from "@/components/bavi/bavi-teams";
import { useRequireAuth } from "@/hooks/use-require-auth";
import { apiSharePayload } from "@/lib/api";

export default function BannerPage() {
  const params = useParams<{ id: string }>();
  const matchId = params.id;
  const { ready, accessToken } = useRequireAuth();
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const shareQuery = useQuery({
    queryKey: ["share", matchId],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiSharePayload(accessToken!, matchId),
  });

  async function downloadPng() {
    if (!cardRef.current || !shareQuery.data) return;
    setBusy(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
      });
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

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  const p = shareQuery.data;
  const starts = p ? new Date(p.startsAt) : null;
  const isBavi = isBaviMatchup(p?.blueTeamColor, p?.yellowTeamColor);

  return (
    <AppShell>
      <Link
        href={`/partidas/${matchId}`}
        className="inline-flex items-center gap-1 text-sm font-bold text-[var(--baba-blue)] underline-offset-2 hover:underline"
      >
        <ChevronLeft className="size-4" />
        Partida
      </Link>

      <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Banner WhatsApp
      </h1>
      <p className="mt-1 text-sm font-medium">
        Gere a imagem e/ou copie o texto para o grupo.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || !p}
          onClick={() => void downloadPng()}
          className="rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
        >
          {busy ? "Gerando…" : "Baixar PNG"}
        </button>
        <button
          type="button"
          disabled={!p}
          onClick={() => void copyText()}
          className="rounded-md bg-[var(--baba-blue)] px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50"
        >
          Copiar texto
        </button>
      </div>

      {p && starts && (
        <>
          <div className="mt-6 overflow-x-auto">
            <div
              ref={cardRef}
              className="relative mx-auto w-[360px] overflow-hidden rounded-xl border-4 border-[var(--baba-yellow)] bg-[var(--baba-blue)] text-white shadow-xl"
              style={{ minHeight: 520 }}
            >
              <div className="absolute inset-0 bg-baba-blue-deep/40" />
              <div className="relative flex flex-col items-center px-5 py-6 text-center">
                <Image
                  src="/logo-baba-tjba.png"
                  alt="Logo"
                  width={100}
                  height={118}
                  className="mb-3 h-auto w-24"
                />
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[var(--baba-yellow)]">
                  Desde 1991 · Piatã
                </p>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-extrabold leading-tight">
                  {p.title}
                </h2>
                <p className="mt-3 rounded-md bg-[var(--baba-yellow)] px-3 py-1 text-sm font-extrabold text-[var(--baba-blue-deep)]">
                  {starts.toLocaleDateString("pt-BR", {
                    weekday: "short",
                    day: "2-digit",
                    month: "2-digit",
                  })}{" "}
                  ·{" "}
                  {starts.toLocaleTimeString("pt-BR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                <p className="mt-4 text-sm font-bold">{p.location}</p>
                {isBavi && (
                  <BaviMatchup
                    compact
                    className="mt-5 w-full"
                    left={{ club: p.blueTeamColor, detail: p.blueCaptainName }}
                    right={{ club: p.yellowTeamColor, detail: p.yellowCaptainName }}
                  />
                )}
                {!isBavi && (p.blueCaptainName || p.yellowCaptainName) && (
                  <div className="mt-5 w-full rounded-lg bg-black/25 px-3 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--baba-yellow)]">
                      Capitães
                    </p>
                    <p className="mt-1 font-[family-name:var(--font-display)] text-xl font-extrabold">
                      {p.blueCaptainName ?? "—"} × {p.yellowCaptainName ?? "—"}
                    </p>
                  </div>
                )}
                <p className="mt-6 font-[family-name:var(--font-display)] text-lg font-extrabold text-[var(--baba-yellow)]">
                  {p.slogan}
                </p>
                <p className="mt-2 text-[10px] font-semibold text-white/70">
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
              {p.whatsappText}
            </pre>
          </section>
        </>
      )}
    </AppShell>
  );
}
