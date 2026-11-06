"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiCreateAnnouncement,
  apiDeleteAnnouncement,
  apiListAnnouncements,
} from "@/lib/api";

export default function ComunicadosPage() {
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const listQuery = useQuery({
    queryKey: ["announcements"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiListAnnouncements(accessToken!),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiCreateAnnouncement(accessToken!, { title, body, publish: true }),
    onSuccess: () => {
      toast.success("Comunicado publicado");
      setTitle("");
      setBody("");
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
      void queryClient.invalidateQueries({ queryKey: ["unread-count"] });
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : "Falha ao publicar"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDeleteAnnouncement(accessToken!, id),
    onSuccess: () => {
      toast.success("Removido");
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
    },
  });

  if (!ready) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        Carregando…
      </main>
    );
  }

  return (
    <AppShell>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-[var(--baba-blue)]">
        Comunicados
      </h1>
      <p className="mt-1 text-sm font-medium">Avisos oficiais da diretoria.</p>

      {isDiretoria && (
        <section className="mt-6 rounded-xl border-2 border-[var(--baba-blue)]/20 bg-white p-4">
          <h2 className="text-sm font-extrabold uppercase text-[var(--baba-blue)]">
            Novo comunicado
          </h2>
          <input
            className="mt-3 w-full rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
            placeholder="Título"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            className="mt-2 w-full rounded-md border-2 border-[var(--baba-blue)]/30 px-3 py-2 text-sm font-semibold"
            rows={4}
            placeholder="Mensagem"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <button
            type="button"
            disabled={!title || !body || createMutation.isPending}
            onClick={() => createMutation.mutate()}
            className="mt-3 rounded-md bg-[var(--baba-yellow)] px-4 py-2 text-sm font-extrabold text-[var(--baba-blue-deep)] disabled:opacity-50"
          >
            Publicar (notifica o grupo no app)
          </button>
        </section>
      )}

      <ul className="mt-6 space-y-3">
        {(listQuery.data ?? []).map((a) => (
          <li
            key={a.id}
            className="rounded-xl border-2 border-[var(--baba-blue)]/15 bg-white p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="font-extrabold text-[var(--baba-blue)]">
                {a.title}
              </h2>
              {isDiretoria && (
                <button
                  type="button"
                  className="text-xs font-bold text-red-700"
                  onClick={() => deleteMutation.mutate(a.id)}
                >
                  Remover
                </button>
              )}
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm font-medium">
              {a.body}
            </p>
            <p className="mt-2 text-xs text-[var(--baba-ink)]/60">
              {a.authorName}
              {a.publishedAt
                ? ` · ${new Date(a.publishedAt).toLocaleString("pt-BR")}`
                : ""}
            </p>
          </li>
        ))}
        {(listQuery.data?.length ?? 0) === 0 && (
          <li className="text-sm text-[var(--baba-ink)]/70">
            Nenhum comunicado ainda.
          </li>
        )}
      </ul>
    </AppShell>
  );
}
