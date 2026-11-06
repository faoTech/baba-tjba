"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import {
  apiListNotifications,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  apiUnreadCount,
} from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

export function NotificationBell() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: ["unread-count"],
    enabled: Boolean(accessToken),
    queryFn: () => apiUnreadCount(accessToken!),
    refetchInterval: 30_000,
  });

  const listQuery = useQuery({
    queryKey: ["notifications"],
    enabled: Boolean(accessToken) && open,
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

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-md bg-white/15 px-3 py-2 text-sm font-bold text-white hover:bg-white/25"
        aria-label="Notificações"
      >
        Sino
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--baba-yellow)] px-1 text-[10px] font-extrabold text-[var(--baba-blue-deep)]">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] rounded-xl border-2 border-[var(--baba-yellow)] bg-white p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-extrabold text-[var(--baba-blue)]">
              Notificações
            </p>
            <button
              type="button"
              className="text-xs font-bold text-[var(--baba-blue)] underline"
              onClick={() => markAll.mutate()}
            >
              Marcar todas
            </button>
          </div>
          <ul className="max-h-72 space-y-2 overflow-y-auto">
            {(listQuery.data ?? []).map((n) => (
              <li
                key={n.id}
                className={`rounded-md px-2 py-2 text-xs ${
                  n.readAt
                    ? "bg-[var(--baba-sand)]"
                    : "bg-yellow-50 ring-1 ring-yellow-200"
                }`}
              >
                <button
                  type="button"
                  className="w-full text-left"
                  onClick={() => {
                    if (!n.readAt) markOne.mutate(n.id);
                  }}
                >
                  <p className="font-extrabold text-[var(--baba-blue)]">
                    {n.title}
                  </p>
                  <p className="mt-0.5 font-medium text-[var(--baba-ink)]/80">
                    {n.body}
                  </p>
                </button>
                {n.linkPath && (
                  <Link
                    href={n.linkPath}
                    className="mt-1 inline-block font-bold text-[var(--baba-blue)] underline"
                    onClick={() => setOpen(false)}
                  >
                    Abrir
                  </Link>
                )}
              </li>
            ))}
            {(listQuery.data?.length ?? 0) === 0 && (
              <li className="text-xs text-[var(--baba-ink)]/60">
                Nenhuma notificação.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
