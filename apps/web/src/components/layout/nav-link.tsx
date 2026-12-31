"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { isNavActive, type NavItem } from "@/lib/nav-config";

type NavLinkProps = {
  item: NavItem;
  pathname: string;
  variant: "header" | "bottom" | "sheet";
  onNavigate?: () => void;
};

function NavActiveStripe({
  variant,
}: {
  variant: NavLinkProps["variant"];
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "absolute rounded-full bg-baba-yellow",
        variant === "sheet"
          ? "inset-y-2 left-0 w-1 bg-baba-blue"
          : variant === "bottom"
            ? "top-0 left-1/2 h-0.5 w-6 -translate-x-1/2"
            : "bottom-0 left-1/2 h-0.5 w-6 -translate-x-1/2",
      )}
    />
  );
}

export function NavLink({
  item,
  pathname,
  variant,
  onNavigate,
}: NavLinkProps) {
  const active = isNavActive(pathname, item.href);
  const Icon = item.icon;

  const base =
    variant === "bottom"
      ? "relative flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-bold"
      : variant === "sheet"
        ? "relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold"
        : "relative flex min-h-9 shrink-0 items-center px-0.5 pb-2 text-xs font-bold sm:text-sm";

  const pillClass =
    variant === "header"
      ? cn(
          "flex min-h-9 items-center rounded-full px-2.5 py-1.5 sm:px-3",
          active
            ? "bg-baba-yellow text-baba-blue-deep"
            : "bg-white/15 text-white hover:bg-white/25",
        )
      : undefined;

  const activeClass =
    variant === "bottom"
      ? "text-baba-blue"
      : variant === "header"
        ? ""
        : active
          ? "bg-baba-yellow text-baba-blue-deep"
          : "";

  const inactiveClass =
    variant === "header"
      ? ""
      : variant === "bottom"
        ? "text-baba-ink"
        : "text-baba-ink hover:bg-muted";

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        base,
        active ? activeClass : inactiveClass,
        variant === "bottom" && active && "text-baba-blue",
      )}
      aria-current={active ? "page" : undefined}
    >
      {active && <NavActiveStripe variant={variant} />}
      {variant !== "header" && (
        <Icon
          className={cn(
            "shrink-0",
            variant === "bottom" ? "size-5" : "size-4",
            variant === "bottom" && active && "text-baba-blue",
          )}
          aria-hidden
        />
      )}
      <span
        className={cn(
          variant === "bottom" ? "leading-tight" : undefined,
          pillClass,
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}
