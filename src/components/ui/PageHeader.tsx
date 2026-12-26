import { cn } from "@/lib/utils";

/**
 * Sticky page header. With `wrap`, phones get the right-hand controls on a second row
 * instead of squeezing everything into one.
 */
export function PageHeader({ children, right, wrap }: { children: React.ReactNode; right?: React.ReactNode; wrap?: boolean }) {
  return (
    <div
      className={cn(
        "sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-line-soft bg-bg/85 px-5 backdrop-blur-xl max-sm:gap-2 max-sm:px-3",
        wrap && "max-sm:h-auto max-sm:flex-wrap max-sm:gap-y-1.5 max-sm:py-2",
      )}
    >
      <div className={cn("flex min-w-0 flex-1 items-center gap-2 text-[13px]", wrap && "max-sm:h-8 max-sm:basis-full")}>{children}</div>
      {right && <div className={cn("flex items-center gap-2", wrap && "max-sm:w-full max-sm:justify-end")}>{right}</div>}
    </div>
  );
}
