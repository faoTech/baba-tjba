import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function MatchBackLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="inline-flex cursor-pointer items-center gap-1 text-sm font-bold text-baba-blue underline-offset-2 hover:underline"
    >
      <ChevronLeft className="size-4" />
      {label}
    </Link>
  );
}
