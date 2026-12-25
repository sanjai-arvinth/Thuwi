export function PageHeader({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-line-soft bg-bg/85 px-5 backdrop-blur-xl max-sm:gap-2 max-sm:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-2 text-[13px]">{children}</div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}
