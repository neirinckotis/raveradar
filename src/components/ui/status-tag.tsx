import { cn } from "@/lib/cn";

const LABELS: Record<string, { label: string; tone: string }> = {
  pending: { label: "Wacht op controle", tone: "border-amber-300/40 text-amber-200" },
  approved: { label: "Goedgekeurd", tone: "border-lime/40 text-lime" },
  rejected: { label: "Afgewezen", tone: "border-danger/50 text-danger" },
  published: { label: "Online", tone: "border-lime/40 text-lime" },
  draft: { label: "Offline", tone: "border-line-strong text-silver" },
  cancelled: { label: "Geannuleerd", tone: "border-danger/50 text-danger" },
};

/** Status label for submissions, organizers and events. */
export function StatusTag({ status, className }: { status: string; className?: string }) {
  const s = LABELS[status] ?? { label: status, tone: "border-line text-silver" };
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center rounded-sm border px-2 text-xs font-medium tracking-wide", s.tone, className)}>
      {s.label}
    </span>
  );
}
