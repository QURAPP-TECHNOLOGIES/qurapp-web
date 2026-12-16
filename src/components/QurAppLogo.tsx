import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

export type QurAppEmblemVariant =
  | "badge"
  | "primary"
  | "ivory"
  | "champagne"
  | "auto";

interface QurAppEmblemProps extends Omit<SVGProps<SVGSVGElement>, "children"> {
  variant?: QurAppEmblemVariant;
  className?: string;
  decorative?: boolean;
}

const PATH_1 =
  "M508.5 481.9 C498.2 481.1 491.9 475.7 483.3 470.1 C469.8 461.1 452.1 452.2 442.0 439.4 C443.0 427.8 451.3 420.6 457.8 411.2 C465.5 400.1 471.7 387.8 477.2 375.6 C493.8 338.4 495.5 299.3 492.0 259.5 C488.2 217.4 464.6 172.0 435.0 142.4 C408.7 116.0 376.9 96.9 340.4 88.0 C205.4 54.9 67.7 180.4 86.2 318.2 C96.0 390.8 138.5 459.3 206.7 489.8 C229.5 500.0 255.6 506.5 280.5 502.9 C294.6 482.5 277.9 460.9 261.2 448.3 C223.6 419.9 187.6 394.0 141.0 382.4 C197.2 358.4 246.5 414.1 289.5 439.9 C302.4 435.6 314.1 423.7 325.2 415.5 C356.2 392.7 401.8 365.6 441.0 382.4 C395.0 392.2 353.4 419.3 317.5 448.8 C302.1 461.5 283.8 481.5 297.5 501.9 C320.1 505.1 346.0 494.4 366.0 484.4 C377.1 478.9 387.2 471.2 399.5 469.9 C432.1 490.1 459.6 523.2 498.1 532.4 C509.3 535.1 522.0 534.6 533.4 532.7 C543.4 531.1 555.7 527.4 562.8 537.6 C570.0 547.9 565.1 562.0 559.3 571.6 C547.3 591.6 527.7 609.9 504.2 614.6 C463.8 622.7 428.6 590.6 397.5 569.9 C384.9 570.5 373.1 575.8 361.0 579.4 C344.4 584.3 326.7 588.4 309.4 589.8 C232.6 596.2 155.9 570.4 99.6 516.9 C43.8 463.9 3.4 388.2 0.1 310.4 C-6.2 161.3 104.1 24.3 252.7 3.1 C285.4 -1.6 318.7 -1.1 351.2 5.2 C375.7 10.0 399.7 18.5 422.0 29.4 C522.4 78.6 577.0 188.7 577.0 297.4 C577.0 346.7 563.7 399.0 538.3 441.6 C530.3 455.0 522.0 473.4 508.5 481.9 Z";

const PATH_2 =
  "M290.5 382.9 C302.1 375.2 312.1 365.6 324.4 358.8 C358.2 339.9 399.5 331.2 437.0 343.4 C422.8 348.2 408.4 351.6 394.7 358.1 C356.8 376.1 323.7 402.3 291.5 428.9 C272.8 417.6 256.5 400.8 238.3 388.1 C219.1 374.7 198.7 362.5 177.0 353.5 C166.9 349.3 156.2 346.8 146.0 343.4 C184.2 332.4 225.2 338.8 259.3 359.1 C270.7 365.9 280.4 374.5 290.5 382.9 Z";

const VARIANT_CLASSES: Record<QurAppEmblemVariant, string> = {
  badge: "",
  primary: "text-[#713700]",
  ivory: "text-[#F8F5F0]",
  champagne: "text-[#C9A46A]",
  auto: "text-[#713700] dark:text-[#F8F5F0]",
};

export function QurAppEmblem({
  variant = "badge",
  className,
  decorative,
  "aria-label": ariaLabel,
  "aria-hidden": ariaHidden,
  ...props
}: QurAppEmblemProps) {
  const isDecorative = decorative ?? (ariaHidden === true || ariaHidden === "true");
  const a11yProps = isDecorative
    ? { "aria-hidden": true as const }
    : {
        role: "img" as const,
        "aria-label": ariaLabel ?? "QurApp Logo",
      };

  if (variant === "badge") {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1024 1024"
        fill="none"
        className={cn("shrink-0", className)}
        {...a11yProps}
        {...props}
      >
        <rect width="1024" height="1024" rx="224" fill="#713700" />
        <rect
          x="10"
          y="10"
          width="1004"
          height="1004"
          rx="214"
          stroke="#F8F5F0"
          strokeOpacity="0.14"
          strokeWidth="20"
        />
        <g transform="translate(221.5 202.0) scale(1.006759 1.006657)" fill="#F8F5F0">
          <path d={PATH_1} />
          <path d={PATH_2} />
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 640 640"
      fill="none"
      className={cn("shrink-0", VARIANT_CLASSES[variant], className)}
      {...a11yProps}
      {...props}
    >
      <g transform="translate(31.5 12.05)" fill="currentColor">
        <path d={PATH_1} />
        <path d={PATH_2} />
      </g>
    </svg>
  );
}

interface QurAppLockupProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
  className?: string;
}

const LOCKUP_SIZES = {
  sm: {
    badge: "h-8 w-8",
    title: "text-base",
    subtitle: "text-[10px]",
    gap: "gap-2.5",
  },
  md: {
    badge: "h-9 w-9",
    title: "text-lg",
    subtitle: "text-[10px]",
    gap: "gap-2.5",
  },
  lg: {
    badge: "h-12 w-12",
    title: "text-2xl",
    subtitle: "text-xs",
    gap: "gap-3",
  },
} as const;

export function QurAppLockup({
  size = "md",
  subtitle,
  className,
}: QurAppLockupProps) {
  const styles = LOCKUP_SIZES[size];

  return (
    <span className={cn("inline-flex items-center", styles.gap, className)}>
      <QurAppEmblem variant="badge" className={styles.badge} decorative />
      <span className="flex flex-col text-start">
        <span
          className={cn(
            "font-display font-bold tracking-tight leading-none text-foreground",
            styles.title
          )}
        >
          QurApp
        </span>
        {subtitle ? (
          <span className={cn("text-muted-foreground font-medium leading-tight mt-0.5", styles.subtitle)}>
            {subtitle}
          </span>
        ) : null}
      </span>
    </span>
  );
}

export default QurAppEmblem;
