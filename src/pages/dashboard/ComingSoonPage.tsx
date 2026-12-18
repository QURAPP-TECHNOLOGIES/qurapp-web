import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface ComingSoonPageProps {
  title: string;
  description: string;
  taskRef: string;
  icon: LucideIcon;
}

export function ComingSoonPage({
  title,
  description,
  taskRef,
  icon: Icon,
}: ComingSoonPageProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-xl mx-auto mt-12 rounded-2xl border border-border/50 bg-card p-8 text-center space-y-4"
    >
      <div className="w-14 h-14 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
        <Icon className="h-7 w-7" />
      </div>
      <div className="space-y-2">
        <Badge variant="outline" className="font-mono text-xs">
          Scheduled: {taskRef}
        </Badge>
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </motion.div>
  );
}
