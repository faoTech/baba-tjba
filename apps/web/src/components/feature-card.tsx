import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type FeatureCardProps = {
  title: string;
  description?: string;
  href?: string;
  onClick?: () => void;
  className?: string;
  children?: React.ReactNode;
};

export function FeatureCard({
  title,
  description,
  href,
  onClick,
  className,
  children,
}: FeatureCardProps) {
  const inner = (
    <Card
      className={cn(
        "border-2 border-baba-blue/20 transition hover:border-baba-blue/40 hover:shadow-sm",
        (href || onClick) && "cursor-pointer",
        className,
      )}
    >
      <CardHeader className="gap-1">
        <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
          {title}
        </CardTitle>
        {description && (
          <CardDescription className="text-sm font-semibold text-muted-foreground">
            {description}
          </CardDescription>
        )}
      </CardHeader>
      {children}
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {inner}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="block w-full text-left">
        {inner}
      </button>
    );
  }

  return inner;
}