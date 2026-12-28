import { cn } from "@/lib/utils";

export function MeetXMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="currentColor" className="text-surface-2" />
      <rect x="1" y="1" width="30" height="30" rx="7" fill="none" stroke="currentColor" className="text-border" />
      <path
        d="M9 9.5 16 16l7-6.5M9 22.5 16 16l7 6.5"
        fill="none"
        stroke="currentColor"
        className="text-primary"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MeetXWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <MeetXMark />
      <span className="font-display text-lg font-semibold tracking-tight">MeetX</span>
    </span>
  );
}
