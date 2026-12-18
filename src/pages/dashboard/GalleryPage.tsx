import { lazy, Suspense, useState } from "react";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { WidgetErrorBoundary } from "@/components/dashboard/shell/WidgetErrorBoundary";

const GalleryList = lazy(() =>
  import("@/components/dashboard/GalleryList").then((m) => ({
    default: m.GalleryList,
  })),
);
const GalleryUpload = lazy(() =>
  import("@/components/dashboard/GalleryUpload").then((m) => ({
    default: m.GalleryUpload,
  })),
);

export function GalleryPage() {
  const [tab, setTab] = useState("list");

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-xl mb-6">
          <TabsTrigger value="list">Manage Photos</TabsTrigger>
          <TabsTrigger value="upload">Upload New Photo</TabsTrigger>
          <TabsTrigger value="assets">Asset Images</TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="mt-0">
          {tab === "list" && (
            <WidgetErrorBoundary widgetName="Gallery List">
              <Suspense fallback={<PageSkeleton />}>
                <GalleryList />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>

        <TabsContent value="upload" className="mt-0">
          {tab === "upload" && (
            <WidgetErrorBoundary widgetName="Gallery Upload">
              <Suspense fallback={<PageSkeleton />}>
                <GalleryUpload />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>

        <TabsContent value="assets" className="mt-0">
          {tab === "assets" && (
            <WidgetErrorBoundary widgetName="Gallery Assets">
              <Suspense fallback={<PageSkeleton />}>
                <GalleryList isGallery={false} />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}

export default GalleryPage;
