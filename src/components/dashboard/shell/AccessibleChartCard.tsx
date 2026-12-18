import { useState, type ReactNode } from "react";
import { BarChart3, Table as TableIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";

export interface ChartTableColumn {
  key: string;
  label: string;
  align?: "start" | "end";
}

export interface AccessibleChartCardProps {
  title: string;
  description?: string;
  className?: string;
  headerExtra?: ReactNode;
  tableCaption: string;
  columns: ChartTableColumn[];
  rows: Array<Record<string, string | number>>;
  children: ReactNode;
}

export function AccessibleChartCard({
  title,
  description,
  className,
  headerExtra,
  tableCaption,
  columns,
  rows,
  children,
}: AccessibleChartCardProps) {
  const { t } = useLanguage();
  const [showTable, setShowTable] = useState(false);

  const renderSemanticTable = (visible: boolean) => (
    <div className={visible ? "overflow-x-auto" : "sr-only"}>
      <table className={visible ? "w-full text-sm text-start border-collapse" : undefined}>
        <caption>{tableCaption}</caption>
        <thead>
          <tr className={visible ? "border-b border-border/60 text-xs text-muted-foreground" : undefined}>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={
                  visible
                    ? `py-2 px-3 font-medium ${col.align === "end" ? "text-end" : "text-start"}`
                    : undefined
                }
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={visible ? "divide-y divide-border/40" : undefined}>
          {rows.map((row, rowIdx) => (
            <tr key={rowIdx} className={visible ? "hover:bg-muted/20" : undefined}>
              {columns.map((col, colIdx) => {
                const value = row[col.key] ?? "";
                if (colIdx === 0) {
                  return (
                    <th
                      key={col.key}
                      scope="row"
                      className={
                        visible
                          ? "py-2 px-3 font-medium text-foreground text-start"
                          : undefined
                      }
                    >
                      {value}
                    </th>
                  );
                }
                return (
                  <td
                    key={col.key}
                    className={
                      visible
                        ? `py-2 px-3 text-foreground ${col.align === "end" ? "text-end font-mono" : "text-start"}`
                        : undefined
                    }
                  >
                    {value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle className="text-foreground">{title}</CardTitle>
          {description && (
            <CardDescription className="text-xs">{description}</CardDescription>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {headerExtra}
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={showTable}
            onClick={() => setShowTable((prev) => !prev)}
            className="h-8 px-2.5 gap-1.5 text-xs"
          >
            {showTable ? (
              <>
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.dashboard.overview.viewChart}</span>
              </>
            ) : (
              <>
                <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.dashboard.overview.viewTable}</span>
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {showTable ? (
          renderSemanticTable(true)
        ) : (
          <>
            <div aria-hidden="true">{children}</div>
            {renderSemanticTable(false)}
          </>
        )}
      </CardContent>
    </Card>
  );
}
