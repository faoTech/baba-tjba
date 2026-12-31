"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CreateAnnouncementSheet } from "@/components/announcements/create-announcement-sheet";
import { AppShell } from "@/components/app-shell";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiDeleteAnnouncement,
  apiListAnnouncements,
  type Announcement,
} from "@/lib/api";

function formatNoticeDate(value: string) {
  return new Date(value).toLocaleString("pt-BR");
}

export default function ComunicadosPage() {
  const { ready, accessToken, user } = useRequireAuth();
  const isDiretoria = user?.role === "DIRETORIA";
  const queryClient = useQueryClient();
  const [toDelete, setToDelete] = useState<Announcement | null>(null);

  const listQuery = useQuery({
    queryKey: ["announcements"],
    enabled: ready && Boolean(accessToken),
    queryFn: () => apiListAnnouncements(accessToken!),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDeleteAnnouncement(accessToken!, id),
    onSuccess: () => {
      toast.success("Removido");
      setToDelete(null);
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao remover",
      ),
  });

  useEffect(() => {
    if (!listQuery.isError) return;
    toast.error(
      listQuery.error instanceof ApiError
        ? listQuery.error.message
        : "Falha ao carregar comunicados",
    );
  }, [listQuery.isError, listQuery.error]);

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  const announcements = listQuery.data ?? [];

  return (
    <AppShell>
      <header>
        <div className="flex items-center justify-between gap-3">
          <h1 className="min-w-0 font-[family-name:var(--font-display)] text-3xl font-extrabold text-baba-blue">
            Comunicados
          </h1>
          {isDiretoria && <CreateAnnouncementSheet />}
        </div>
      </header>

      {listQuery.isLoading ? (
        <p className="mt-6 text-sm font-semibold">Carregando comunicados…</p>
      ) : listQuery.isError ? (
        <EmptyState
          className="mt-6"
          title="Não foi possível carregar os comunicados"
          description="Tente novamente em instantes."
          action={
            <Button
              type="button"
              className="min-h-11 font-extrabold"
              onClick={() => void listQuery.refetch()}
            >
              Tentar de novo
            </Button>
          }
        />
      ) : announcements.length === 0 ? (
        <EmptyState
          className="mt-6"
          title="Nenhum comunicado ainda"
          description={
            isDiretoria
              ? "Publique o primeiro aviso para o grupo."
              : "Quando a diretoria publicar um aviso, ele aparece aqui."
          }
        />
      ) : (
        <ul className="mt-6 space-y-3">
          {announcements.map((item) => (
            <li key={item.id}>
              <Card className="border-2 border-baba-blue/15">
                <CardHeader>
                  <CardTitle className="font-extrabold text-baba-blue">
                    {item.title}
                  </CardTitle>
                  {isDiretoria && (
                    <CardAction>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="min-h-11 min-w-11 text-red-700 hover:text-red-800"
                        aria-label={`Remover ${item.title}`}
                        onClick={() => setToDelete(item)}
                      >
                        <X className="size-5" aria-hidden />
                      </Button>
                    </CardAction>
                  )}
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-wrap text-sm font-medium">
                    {item.body}
                  </p>
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">
                    {item.authorName}
                    {item.publishedAt
                      ? ` · ${formatNoticeDate(item.publishedAt)}`
                      : ""}
                  </p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={Boolean(toDelete)}
        onOpenChange={(open) => {
          if (!open && !deleteMutation.isPending) setToDelete(null);
        }}
      >
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
              Remover comunicado
            </SheetTitle>
            <SheetDescription className="font-medium">
              {toDelete
                ? `“${toDelete.title}” sai da lista de avisos.`
                : "Este aviso sai da lista."}
            </SheetDescription>
          </SheetHeader>
          <SheetFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 font-extrabold"
              disabled={deleteMutation.isPending}
              onClick={() => setToDelete(null)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-11 bg-red-700 font-extrabold text-white hover:bg-red-800"
              disabled={!toDelete || deleteMutation.isPending}
              onClick={() => {
                if (toDelete) deleteMutation.mutate(toDelete.id);
              }}
            >
              {deleteMutation.isPending ? "Removendo…" : "Remover"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}
