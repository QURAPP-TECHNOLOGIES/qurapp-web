import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { AccessibleChartCard } from "@/components/dashboard/shell/AccessibleChartCard";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatLocaleNumber } from "@/lib/localeFormat";

export interface UserGrowthPoint {
  label: string;
  registered: number;
  active: number;
  previousActive?: number;
}

export function UserGrowthChart({ data = [] }: { data?: UserGrowthPoint[] }) {
  const { t, language } = useLanguage();

  const rows = data.map((row) => ({
    label: row.label,
    registered: formatLocaleNumber(row.registered, language),
    active: formatLocaleNumber(row.active, language),
  }));

  return (
    <AccessibleChartCard
      title={t.dashboard.overview.userGrowthTitle}
      tableCaption={t.dashboard.overview.userGrowthTitle}
      columns={[
        { key: "label", label: "Period" },
        { key: "registered", label: "Registered" },
        { key: "active", label: "Active" },
      ]}
      rows={rows}
    >
      {data.length === 0 ? (
        <div className="h-[280px] flex items-center justify-center text-xs text-muted-foreground">
          No growth series ingested for the selected period yet.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
            <Tooltip
              contentStyle={{
                backgroundColor: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: "8px",
              }}
            />
            <Area
              type="monotone"
              dataKey="registered"
              stroke="hsl(var(--primary))"
              fill="hsl(var(--primary) / 0.2)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="active"
              stroke="hsl(142, 76%, 36%)"
              fill="hsl(142, 76%, 36%, 0.15)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </AccessibleChartCard>
  );
}
