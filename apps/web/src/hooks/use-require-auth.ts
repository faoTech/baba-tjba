"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiMe } from "@/lib/api";
import { firstAccessPath, needsFirstAccess } from "@/lib/onboarding";
import { useAuthStore } from "@/stores/auth-store";

export function useRequireAuth() {
  const router = useRouter();
  const pathname = usePathname();
  const { accessToken, user, setUser, clearSession } = useAuthStore();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated && !accessToken) {
      router.replace("/login");
    }
  }, [hydrated, accessToken, router]);

  useEffect(() => {
    if (!hydrated || !accessToken) return;
    let cancelled = false;
    void apiMe(accessToken)
      .then((fresh) => {
        if (!cancelled) setUser(fresh);
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
          router.replace("/login");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, setUser, clearSession, router]);

  useEffect(() => {
    if (!hydrated || !user) return;
    if (
      needsFirstAccess(user) &&
      !pathname.startsWith("/primeiro-acesso")
    ) {
      router.replace(firstAccessPath());
    }
  }, [hydrated, user, pathname, router]);

  return {
    ready:
      hydrated &&
      Boolean(accessToken && user) &&
      !needsFirstAccess(user),
    accessToken,
    user,
  };
}
