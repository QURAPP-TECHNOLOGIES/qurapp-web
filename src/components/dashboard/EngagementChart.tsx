import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { AccessibleChartCard } from "@/components/dashboard/shell/AccessibleChartCard";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatLocaleNumber } from "@/lib/localeFormat";

export interface EngagementSurfacePoint {
  surface: string;
  sessions: number;
}

export function EngagementChart({
  data = [],
}: {
  data?: EngagementSurfacePoint[];
}) {
  const { t, language } = useLanguage();

  const rows = data.map((row) => ({
    surface: row.surface,
    sessions: formatLocaleNumber(row.sessions, language),
  }));

  return (
    <AccessibleChartCard
      title={t.dashboard.overview.weeklyEngagementTitle}
      tableCaption={t.dashboard.overview.weeklyEngagementTitle}
      columns={[
        { key: "surface", label: "Surface" },
        { key: "sessions", label: "Sessions" },
      ]}
      rows={rows}
    >
      {data.length === 0 ? (
        <div className="h-[280px] flex items-center justify-center text-xs text-muted-foreground">
          No surface engagement telemetry ingested yet.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="surface" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
              }}
            />
            <Bar dataKey="sessions" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </AccessibleChartCard>
  );
}
