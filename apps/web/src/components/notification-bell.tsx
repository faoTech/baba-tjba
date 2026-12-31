"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  ApiError,
  apiListNotifications,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  apiUnreadCount,
  type AppNotification,
} from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

function formatNoticeDate(value: string) {
  return new Date(value).toLocaleString("pt-BR");
}

export function NotificationBell() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const countQuery = useQuery({
    queryKey: ["unread-count"],
    enabled: Boolean(accessToken),
    queryFn: () => apiUnreadCount(accessToken!),
    refetchInterval: 30_000,
  });

  const listQuery = useQuery({
    queryKey: ["notifications"],
    enabled: open && Boolean(accessToken),
    queryFn: () => apiListNotifications(accessToken!),
  });

  const markAll = useMutation({
    mutationFn: () => apiMarkAllNotificationsRead(accessToken!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["unread-count"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markOne = useMutation({
    mutationFn: (id: string) => apiMarkNotificationRead(accessToken!, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["unread-count"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const count = countQuery.data?.count ?? 0;
  const items = listQuery.data ?? [];
  const unreadInList = items.some((item) => !item.readAt);
  const showMarkAll = count > 0 || unreadInList;

  const openNotice = (notice: AppNotification) => {
    if (!notice.readAt) markOne.mutate(notice.id);
    if (notice.linkPath) {
      setOpen(false);
      router.push(notice.linkPath);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          void queryClient.invalidateQueries({ queryKey: ["notifications"] });
          void queryClient.invalidateQueries({ queryKey: ["unread-count"] });
        }
      }}
    >
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative min-h-11 min-w-11 bg-white/15 text-white hover:bg-white/25 hover:text-white"
            aria-label="Notificações"
          />
        }
      >
        <BellIcon className="size-5" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-baba-yellow px-1 text-[10px] font-extrabold text-baba-blue-deep">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </SheetTrigger>
      <SheetContent
        side="right"
        className="overflow-hidden data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader>
          <div className="flex items-start justify-between gap-3 pr-8">
            <div>
              <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
                Notificações
              </SheetTitle>
            </div>
            {showMarkAll && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0 font-extrabold"
                disabled={markAll.isPending}
                onClick={() => markAll.mutate()}
              >
                {markAll.isPending ? "Marcando…" : "Marcar todas"}
              </Button>
            )}
          </div>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4">
          {listQuery.isLoading && (
            <p className="py-6 text-sm font-semibold text-muted-foreground">
              Carregando notificações…
            </p>
          )}

          {listQuery.isError && (
            <div className="rounded-xl border-2 border-baba-blue/15 bg-muted px-3 py-4">
              <p className="text-sm font-semibold">
                {listQuery.error instanceof ApiError
                  ? listQuery.error.message
                  : "Não foi possível carregar as notificações."}
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-3 min-h-11 font-extrabold"
                onClick={() => void listQuery.refetch()}
              >
                Tentar de novo
              </Button>
            </div>
          )}

          {!listQuery.isLoading && !listQuery.isError && items.length === 0 && (
            <p className="py-6 text-sm font-semibold text-muted-foreground">
              Nenhuma notificação.
            </p>
          )}

          {!listQuery.isLoading &&
            !listQuery.isError &&
            items.map((notice) => (
              <button
                key={notice.id}
                type="button"
                className={`min-h-11 w-full rounded-xl px-3 py-3 text-left transition ${
                  notice.readAt ? "bg-muted" : "bg-baba-yellow/25"
                }`}
                onClick={() => openNotice(notice)}
              >
                <p className="text-sm font-extrabold text-baba-blue">
                  {notice.title}
                </p>
                <p className="mt-1 text-sm font-medium text-muted-foreground">
                  {notice.body}
                </p>
                <p className="mt-2 text-xs font-semibold text-baba-ink/60">
                  {formatNoticeDate(notice.createdAt)}
                </p>
              </button>
            ))}
        </div>

        <SheetFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href="/comunicados"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-2.5 text-sm font-extrabold hover:bg-muted"
            onClick={() => setOpen(false)}
          >
            Ver comunicados
          </Link>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
