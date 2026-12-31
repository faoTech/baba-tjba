"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

export function usePickingRedirect(
  matchId: string | undefined,
  status: string | null | undefined,
) {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!matchId || status !== "PICKING" || !pathname) return;
    const matchBase = `/partidas/${matchId}`;
    const escalacao = `${matchBase}/escalacao`;
    if (!pathname.startsWith(matchBase)) return;
    if (pathname === escalacao || pathname.startsWith(`${escalacao}/`)) return;
    router.replace(escalacao);
  }, [matchId, pathname, router, status]);
}
