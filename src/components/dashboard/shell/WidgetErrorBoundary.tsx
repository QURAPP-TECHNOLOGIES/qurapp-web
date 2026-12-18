import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";
import { captureWebException } from "@/lib/telemetry";

interface WidgetErrorBoundaryInnerProps {
  widgetName: string;
  errorSuffix: string;
  resetLabel: string;
  children: React.ReactNode;
}

interface WidgetErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

function isDynamicImportError(message: string | null): boolean {
  if (!message) return false;
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk .* failed|ChunkLoadError/i.test(
    message,
  );
}

class WidgetErrorBoundaryInner extends React.Component<
  WidgetErrorBoundaryInnerProps,
  WidgetErrorBoundaryState
> {
  constructor(props: WidgetErrorBoundaryInnerProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): WidgetErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected rendering failure",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    captureWebException(error, {
      widgetName: this.props.widgetName,
      componentStack: info.componentStack,
    });
  }

  handleReset = (): void => {
    if (
      isDynamicImportError(this.state.errorMessage) &&
      typeof window !== "undefined"
    ) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, errorMessage: null });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                {this.props.widgetName} {this.props.errorSuffix}
              </h3>
              <p className="text-xs text-muted-foreground">
                {this.state.errorMessage || "Unexpected rendering failure"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={this.handleReset}
            className="gap-1.5 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {this.props.resetLabel}
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

export function WidgetErrorBoundary({
  widgetName,
  children,
}: {
  widgetName: string;
  children: React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <WidgetErrorBoundaryInner
      widgetName={widgetName}
      errorSuffix={t.dashboard.shell.widgetErrorSuffix}
      resetLabel={t.dashboard.shell.resetWidgetView}
    >
      {children}
    </WidgetErrorBoundaryInner>
  );
}
