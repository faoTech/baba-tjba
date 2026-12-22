"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { BellIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  apiListNotifications,
  apiMarkAllNotificationsRead,
  apiMarkNotificationRead,
  apiUnreadCount,
} from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

export function NotificationBell() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: ["unread-count"],
    enabled: Boolean(accessToken),
    queryFn: () => apiUnreadCount(accessToken!),
    refetchInterval: 30_000,
  });

  const listQuery = useQuery({
    queryKey: ["notifications"],
    enabled: Boolean(accessToken),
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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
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
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-80 max-w-[calc(100vw-2rem)] border-2 border-baba-yellow p-2"
      >
        <div className="flex items-center justify-between px-2 py-1">
          <DropdownMenuLabel className="p-0 font-extrabold text-baba-blue">
            Notificações
          </DropdownMenuLabel>
          <button
            type="button"
            className="text-xs font-bold text-baba-blue underline"
            onClick={() => markAll.mutate()}
          >
            Marcar todas
          </button>
        </div>
        <DropdownMenuSeparator />
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {items.map((n) => (
            <li key={n.id}>
              <DropdownMenuItem
                className={`flex cursor-pointer flex-col items-start gap-0.5 rounded-md px-2 py-2 ${
                  n.readAt ? "bg-muted" : "bg-baba-yellow/25"
                }`}
                onClick={() => {
                  if (!n.readAt) markOne.mutate(n.id);
                }}
              >
                <p className="text-xs font-extrabold text-baba-blue">{n.title}</p>
                <p className="text-xs font-medium text-muted-foreground">
                  {n.body}
                </p>
                {n.linkPath && (
                  <Link
                    href={n.linkPath}
                    className="mt-1 text-xs font-bold text-baba-blue underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Abrir
                  </Link>
                )}
              </DropdownMenuItem>
            </li>
          ))}
          {items.length === 0 && (
            <li className="px-2 py-3 text-xs font-medium text-muted-foreground">
              Nenhuma notificação.
            </li>
          )}
        </ul>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-10 cursor-pointer justify-center font-extrabold text-baba-blue"
          render={<Link href="/comunicados" />}
        >
          Ver avisos
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}