import { cn } from "@/lib/utils";
import type { PhaseLabel } from "@/lib/constants";

export function PhaseBadge({ phase }: { phase: PhaseLabel }) {
  return (
    <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 ring-1 ring-blue-200 ring-inset">
      {phase}
    </span>
  );
}

export function PlaceholderBanner({
  phase,
  title,
}: {
  phase: PhaseLabel;
  title: string;
}) {
  return (
    <div className="rounded-lg border border-dashed border-blue-300 bg-blue-50 px-4 py-3 text-sm text-blue-900">
      <div className="mb-1 flex items-center gap-2">
        <PhaseBadge phase={phase} />
        <span className="font-medium">Scaffold placeholder</span>
      </div>
      <p>{title} — UI and business logic will be implemented in {phase}.</p>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  phase,
  children,
}: {
  title: string;
  description?: string;
  phase?: PhaseLabel;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {phase ? <PhaseBadge phase={phase} /> : null}
        </div>
        {description ? <p className="max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border border-border bg-card p-5 shadow-sm", className)}>
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <Card>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-3xl font-semibold">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}
