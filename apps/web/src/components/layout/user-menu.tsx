"use client";

import { useRouter } from "next/navigation";
import { LogOutIcon, UserIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PERFIL_PATH } from "@/lib/nav-config";
import type { PublicUser } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export function UserMenu({ user }: { user: PublicUser }) {
  const router = useRouter();
  const clearSession = useAuthStore((s) => s.clearSession);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="min-h-11 min-w-11 rounded-full bg-white/15 p-0 text-white hover:bg-white/25 hover:text-white"
            aria-label="Menu da conta"
          />
        }
      >
        <Avatar size="sm" className="size-9 border-2 border-baba-yellow">
          <AvatarFallback className="bg-baba-yellow text-xs font-extrabold text-baba-blue-deep">
            {initials(user.name)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-56">
        <DropdownMenuLabel className="font-extrabold text-baba-blue">
          {user.name}
        </DropdownMenuLabel>
        <p className="px-2 pb-1 text-xs font-semibold text-muted-foreground">
          {user.role}
        </p>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-10 cursor-pointer gap-2 font-bold text-baba-ink"
          onClick={() => router.push(PERFIL_PATH)}
        >
          <UserIcon className="size-4 text-baba-blue" />
          Meu perfil
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="min-h-10 cursor-pointer gap-2 font-bold"
          onClick={() => {
            clearSession();
            router.push("/login");
          }}
        >
          <LogOutIcon className="size-4" />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}