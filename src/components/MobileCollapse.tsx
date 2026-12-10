import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Vysvetľujúci text: na mobile zbalený pod „Vysvetlivky ▾“, na PC vždy viditeľný.
 * Farebné stupnice a legendy sem nepatria – tie musia ostať viditeľné.
 */
export default function MobileCollapse({
  children,
  label = "Vysvetlivky",
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <>
      <details className={cn("group sm:hidden", className)}>
        <summary className="flex cursor-pointer list-none items-center gap-1 text-xs font-medium text-primary [&::-webkit-details-marker]:hidden">
          {label}
          <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-2">{children}</div>
      </details>
      <div className={cn("hidden sm:block", className)}>{children}</div>
    </>
  );
}
