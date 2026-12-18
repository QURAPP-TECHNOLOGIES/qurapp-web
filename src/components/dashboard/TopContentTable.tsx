import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BookOpen } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatCompactNumber, isolateBidi } from "@/lib/localeFormat";

export interface TopContentItem {
  id: string;
  title: string;
  type: string;
  views: number;
  completionPct: number;
}

export function TopContentTable({
  items = [],
}: {
  items?: TopContentItem[];
}) {
  const { t, language } = useLanguage();

  return (
    <Card className="bg-card border-border/50 h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-lg font-semibold">
          {t.dashboard.overview.topContentTitle}
        </CardTitle>
        <Link
          to="/dashboard/analytics/content-ai"
          className="text-xs font-medium text-primary hover:underline shrink-0"
        >
          Deep dive
        </Link>
      </CardHeader>
      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">
            No top content telemetry ingested yet.
          </p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
                  <span className="font-medium text-foreground truncate">
                    {isolateBidi(item.title)}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                  {formatCompactNumber(item.views, language)}
                </span>
              </div>
              <Progress value={Math.min(100, Math.max(0, item.completionPct))} className="h-1.5" />
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
