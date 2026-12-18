import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: string;
  change: string;
  changeType: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  iconColor?: string;
  sparkline?: number[];
  to?: string;
}

export function StatsCard({
  title,
  value,
  change,
  changeType,
  icon: Icon,
  iconColor = "text-primary",
  sparkline = [],
  to,
}: StatsCardProps) {
  const max = sparkline.length > 0 ? Math.max(...sparkline, 1) : 1;
  const min = sparkline.length > 0 ? Math.min(...sparkline, 0) : 0;
  const span = Math.max(max - min, 1);
  const points =
    sparkline.length >= 2
      ? sparkline
          .slice(-14)
          .map((v, i, arr) => {
            const x = (i / Math.max(arr.length - 1, 1)) * 78 + 1;
            const y = 22 - ((v - min) / span) * 18;
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ")
      : null;

  const card = (
    <Card className="bg-card border-border/50 hover:border-primary/30 transition-all duration-300 h-full">
      <CardContent className="p-5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground truncate">
              {title}
            </p>
            <p className="text-2xl font-bold text-foreground tabular-nums">
              {value}
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-primary/10 shrink-0">
            <Icon className={cn("h-5 w-5", iconColor)} aria-hidden="true" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-2 mt-auto">
          <p
            className={cn(
              "text-xs font-medium truncate",
              changeType === "positive" && "text-emerald-600 dark:text-emerald-400",
              changeType === "negative" && "text-destructive",
              changeType === "neutral" && "text-muted-foreground",
            )}
          >
            {change}
          </p>
          {points && (
            <svg viewBox="0 0 80 24" className="h-6 w-20 text-primary shrink-0" aria-hidden="true">
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
            </svg>
          )}
        </div>
      </CardContent>
    </Card>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {card}
      </Link>
    );
  }
  return card;
}
