import { STATUS_META, type Priority, type Status } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Linear-style status glyphs, drawn as SVG so they stay crisp at 14px. */
export function StatusIcon({ status, className, size = 14 }: { status: Status; className?: string; size?: number }) {
  const c = STATUS_META[status].color;
  const common = { width: size, height: size, viewBox: "0 0 14 14", className: cn("shrink-0", className) };
  switch (status) {
    case "backlog":
      return (
        <svg {...common} fill="none">
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" strokeDasharray="1.6 1.9" />
        </svg>
      );
    case "todo":
      return (
        <svg {...common} fill="none">
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
        </svg>
      );
    case "in_progress":
      return (
        <svg {...common} fill="none">
          <circle cx="7" cy="7" r="5.5" stroke={c} strokeWidth="1.5" />
          <path d="M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z" fill={c} />
        </svg>
      );
    case "done":
      return (
        <svg {...common} fill="none">
          <circle cx="7" cy="7" r="6.25" fill={c} />
          <path d="M4.4 7.2 6.2 9 9.6 5.2" stroke="#0d0e11" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "canceled":
      return (
        <svg {...common} fill="none">
          <circle cx="7" cy="7" r="6.25" fill={c} />
          <path d="M5 5l4 4M9 5 5 9" stroke="#0d0e11" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function PriorityIcon({ priority, className, size = 14 }: { priority: Priority; className?: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 14 14", className: cn("shrink-0", className) };
  if (priority === 0)
    return (
      <svg {...common} fill="#6b6f78">
        <rect x="1.5" y="6.25" width="2.5" height="1.5" rx=".5" />
        <rect x="5.75" y="6.25" width="2.5" height="1.5" rx=".5" />
        <rect x="10" y="6.25" width="2.5" height="1.5" rx=".5" />
      </svg>
    );
  if (priority === 1)
    return (
      <svg {...common}>
        <rect x="1" y="1" width="12" height="12" rx="3" fill="#f76b15" />
        <rect x="6.2" y="3.4" width="1.6" height="4.6" rx=".8" fill="#0d0e11" />
        <rect x="6.2" y="9" width="1.6" height="1.6" rx=".8" fill="#0d0e11" />
      </svg>
    );
  const filled = priority === 2 ? 3 : priority === 3 ? 2 : 1;
  return (
    <svg {...common}>
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={1.5 + i * 4}
          y={9 - i * 3}
          width="3"
          height={3.5 + i * 3}
          rx="1"
          fill={i < filled ? "#b4b8c0" : "#3a3d47"}
        />
      ))}
    </svg>
  );
}
