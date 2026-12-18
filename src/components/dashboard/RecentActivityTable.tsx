import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatRelativeTime, isolateBidi } from "@/lib/localeFormat";

export interface RecentActivityItem {
  id: string;
  actor: string;
  action: string;
  type: string;
  createdAt: string;
}

export function RecentActivityTable({
  items = [],
}: {
  items?: RecentActivityItem[];
}) {
  const { t, language } = useLanguage();

  return (
    <Card className="bg-card border-border/50 h-full">
      <CardHeader>
        <CardTitle className="text-lg font-semibold">
          {t.dashboard.overview.recentActivityTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground py-6 text-center">
            No recent platform activity recorded yet.
          </p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3 min-w-0"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar className="h-8 w-8 shrink-0">
                  <AvatarFallback className="text-xs font-semibold">
                    {item.actor.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate" dir="ltr">
                    {isolateBidi(item.actor, "ltr")}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {item.action}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <Badge variant="outline" className="text-[11px]">
                  {item.type}
                </Badge>
                <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                  {formatRelativeTime(item.createdAt, language)}
                </span>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
