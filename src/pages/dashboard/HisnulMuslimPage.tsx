import { lazy, Suspense, useState } from "react";
import { motion } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageSkeleton } from "@/components/dashboard/shell/DashboardSkeleton";
import { WidgetErrorBoundary } from "@/components/dashboard/shell/WidgetErrorBoundary";

const HisnulMuslimAudio = lazy(() =>
  import("@/components/dashboard/HisnulMuslimAudio").then((m) => ({
    default: m.HisnulMuslimAudio,
  })),
);
const HisnulMuslimConfig = lazy(() =>
  import("@/components/dashboard/HisnulMuslimConfig").then((m) => ({
    default: m.HisnulMuslimConfig,
  })),
);
const HisnulMuslimFeedback = lazy(() =>
  import("@/components/dashboard/HisnulMuslimFeedback").then((m) => ({
    default: m.HisnulMuslimFeedback,
  })),
);

export function HisnulMuslimPage() {
  const [tab, setTab] = useState("audio");

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-6"
    >
      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 max-w-xl mb-6">
          <TabsTrigger value="audio">Manage Audio Assets</TabsTrigger>
          <TabsTrigger value="config">Version Configuration</TabsTrigger>
          <TabsTrigger value="feedback">User Feedbacks</TabsTrigger>
        </TabsList>

        <TabsContent value="audio" className="mt-0">
          {tab === "audio" && (
            <WidgetErrorBoundary widgetName="Hisnul Muslim Audio">
              <Suspense fallback={<PageSkeleton />}>
                <HisnulMuslimAudio />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>

        <TabsContent value="config" className="mt-0">
          {tab === "config" && (
            <WidgetErrorBoundary widgetName="Hisnul Muslim Config">
              <Suspense fallback={<PageSkeleton />}>
                <HisnulMuslimConfig />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>

        <TabsContent value="feedback" className="mt-0">
          {tab === "feedback" && (
            <WidgetErrorBoundary widgetName="Hisnul Muslim Feedback">
              <Suspense fallback={<PageSkeleton />}>
                <HisnulMuslimFeedback />
              </Suspense>
            </WidgetErrorBoundary>
          )}
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}

export default HisnulMuslimPage;
