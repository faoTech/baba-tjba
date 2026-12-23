import type { PublicUser } from "@/lib/api";

export function needsFirstAccess(user: PublicUser | null | undefined): boolean {
  if (!user) return false;
  return Boolean(user.mustChangePassword) || user.onboardingCompleted === false;
}

export function firstAccessPath(token?: string | null): string {
  return token ? `/primeiro-acesso/${token}` : "/primeiro-acesso";
}
