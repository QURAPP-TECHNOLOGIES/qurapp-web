import * as React from "react";
import { toast as sonnerToast } from "sonner";
import type { ToastActionElement, ToastProps } from "@/components/ui/toast";

type ToasterToast = ToastProps & {
  id: string;
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: ToastActionElement;
};

type ToastInput = Omit<ToasterToast, "id">;

function toast({ title, description, variant, ..._rest }: ToastInput) {
  const titleText = typeof title === "string" || typeof title === "number" ? String(title) : title;
  const descText =
    typeof description === "string" || typeof description === "number"
      ? String(description)
      : description;

  const id =
    variant === "destructive"
      ? sonnerToast.error(titleText ?? "Error", descText ? { description: descText } : undefined)
      : sonnerToast(titleText ?? "", descText ? { description: descText } : undefined);

  const idStr = String(id);
  return {
    id: idStr,
    dismiss: () => sonnerToast.dismiss(id),
    update: (next: ToasterToast) => {
      sonnerToast.dismiss(id);
      toast(next);
    },
  };
}

function useToast() {
  return React.useMemo(
    () => ({
      toasts: [] as ToasterToast[],
      toast,
      dismiss: (toastId?: string) => sonnerToast.dismiss(toastId),
    }),
    [],
  );
}

export { useToast, toast };
