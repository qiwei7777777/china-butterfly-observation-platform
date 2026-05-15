import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Badge({
  children,
  className
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md bg-accent px-3 py-1 text-xs font-medium text-accent-foreground",
        className
      )}
    >
      {children}
    </span>
  );
}
