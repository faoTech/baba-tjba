"use client";

import { useQuery } from "@tanstack/react-query";
import { apiTidesMonth, apiTidesNow } from "@/lib/api";

const MONTH_STALE_MS = 12 * 60 * 60 * 1000;
const MONTH_GC_MS = 24 * 60 * 60 * 1000;
const NOW_STALE_MS = 60 * 1000;

export function bahiaCalendarParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bahia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? "0");
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function useTideNowQuery(
  token: string | null | undefined,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ["tides-now"],
    enabled: enabled && Boolean(token),
    staleTime: NOW_STALE_MS,
    refetchOnWindowFocus: false,
    queryFn: () => apiTidesNow(token!),
  });
}

export function useTideMonthQuery(
  token: string | null | undefined,
  year: number,
  month: number | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["tides-month", year, month],
    enabled:
      enabled &&
      Boolean(token) &&
      month != null &&
      Number.isInteger(month) &&
      month >= 1 &&
      month <= 12,
    staleTime: MONTH_STALE_MS,
    gcTime: MONTH_GC_MS,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: () => apiTidesMonth(token!, month),
  });
}
