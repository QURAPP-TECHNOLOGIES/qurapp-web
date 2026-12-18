import { lazy, Suspense, useState } from "react";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { WidgetErrorBoundary } from "@/components/dashboard/shell/WidgetErrorBoundary";

const QuranAssetsList = lazy(() =>
  import("@/components/dashboard/QuranAssetsList").then((m) => ({
    default: m.QuranAssetsList,
  })),
);
const MushafReviewQueue = lazy(() =>
  import("@/components/dashboard/MushafReviewQueue").then((m) => ({
    default: m.MushafReviewQueue,
  })),
);
const QuranAssetsUpload = lazy(() =>
  import("@/components/dashboard/QuranAssetsUpload").then((m) => ({
    default: m.QuranAssetsUpload,
  })),
);

export function QuranAssetsPage() {
  const [tab, setTab] = useState("list");

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-2xl mb-6">
          <TabsTrigger value="list">Manage Assets</TabsTrigger>
          <TabsTrigger value="review">Mushaf Review Queue</TabsTrigger>
          <TabsTrigger value="upload">Upload New Asset</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-0">
          {tab === "list" && (
            <WidgetErrorBoundary widgetName="Quran Assets List">
              <Suspense fallback={<PageSkeleton />}>
                <QuranAssetsList />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>

        <TabsContent value="review" className="mt-0">
          {tab === "review" && (
            <WidgetErrorBoundary widgetName="Mushaf Review Queue">
              <Suspense fallback={<PageSkeleton />}>
                <MushafReviewQueue />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>

        <TabsContent value="upload" className="mt-0">
          {tab === "upload" && (
            <WidgetErrorBoundary widgetName="Quran Assets Upload">
              <Suspense fallback={<PageSkeleton />}>
                <QuranAssetsUpload />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}

export default QuranAssetsPage;
