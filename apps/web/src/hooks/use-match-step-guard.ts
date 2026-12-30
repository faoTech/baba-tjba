"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  currentMatchHref,
  matchStepLockReason,
  matchStepUnlocked,
  type MatchStepId,
} from "@/lib/match-steps";

export function useMatchStepGuard(
  matchId: string,
  status: string | null | undefined,
  step: MatchStepId,
) {
  const router = useRouter();
  const unlocked = matchStepUnlocked(status, step);

  useEffect(() => {
    if (!status || unlocked) return;
    toast.error(matchStepLockReason(step));
    router.replace(currentMatchHref(matchId, status));
  }, [matchId, router, status, step, unlocked]);

  return unlocked;
}
