import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { AccessibleChartCard } from "@/components/dashboard/shell/AccessibleChartCard";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatLocaleNumber } from "@/lib/localeFormat";

const PALETTE = [
  "hsl(var(--primary))",
  "hsl(142, 76%, 36%)",
  "hsl(38, 92%, 50%)",
  "hsl(280, 65%, 60%)",
  "hsl(200, 80%, 50%)",
  "hsl(340, 75%, 55%)",
  "hsl(var(--muted-foreground))",
];

export interface LanguageSharePoint {
  locale: string;
  users: number;
  sharePct: number;
}

export function LanguageDistributionChart({
  data = [],
}: {
  data?: LanguageSharePoint[];
}) {
  const { t, language } = useLanguage();

  const chartData = data.map((d, idx) => ({
    name: d.locale.toUpperCase(),
    value: d.sharePct,
    users: d.users,
    color: PALETTE[idx % PALETTE.length],
  }));

  const rows = data.map((row) => ({
    locale: row.locale.toUpperCase(),
    users: formatLocaleNumber(row.users, language),
    share: `${formatLocaleNumber(row.sharePct, language)}%`,
  }));

  return (
    <AccessibleChartCard
      title={t.dashboard.overview.languageDistributionTitle}
      tableCaption={t.dashboard.overview.languageDistributionTitle}
      columns={[
        { key: "locale", label: "Locale" },
        { key: "users", label: "Users" },
        { key: "share", label: "Share" },
      ]}
      rows={rows}
    >
      {chartData.length === 0 ? (
        <div className="h-[280px] flex items-center justify-center text-xs text-muted-foreground">
          No language distribution data available yet.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={90}
              paddingAngle={2}
            >
              {chartData.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
    </AccessibleChartCard>
  );
}
