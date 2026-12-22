import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

export function EmptyState({
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <Card className={cn("border-2 border-baba-blue/15", className)}>
      <CardHeader className="text-center">
        <CardTitle className="font-[family-name:var(--font-display)] text-baba-blue">
          {title}
        </CardTitle>
        {description && (
          <CardDescription className="font-medium text-muted-foreground">
            {description}
          </CardDescription>
        )}
      </CardHeader>
      {action && (
        <CardContent className="flex justify-center pb-6">{action}</CardContent>
      )}
    </Card>
  );
}