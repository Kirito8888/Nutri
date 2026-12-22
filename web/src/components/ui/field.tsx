import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "./cn";

const control =
  "w-full rounded-md border border-border-input bg-surface px-3 text-base text-text placeholder:text-text-muted disabled:bg-surface-muted disabled:text-text-muted aria-invalid:border-danger aria-invalid:ring-1 aria-invalid:ring-danger md:text-sm";

type Base = { label: string; hint?: string; error?: string };

function Wrapper({ id, label, hint, error, children }: Base & { id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      {children}
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-xs text-danger">{error}</p>
      ) : (
        hint && <p id={`${id}-note`} className="text-xs text-text-muted">{hint}</p>
      )}
    </div>
  );
}

function useField(p: Base & { id?: string }) {
  const auto = useId();
  const id = p.id ?? auto;
  return { id, "aria-invalid": p.error ? true : undefined, "aria-describedby": p.error || p.hint ? `${id}-note` : undefined };
}

export function Input({ label, hint, error, unit, className, ...rest }: Base & ComponentProps<"input"> & { unit?: string }) {
  const a = useField({ label, hint, error, id: rest.id });
  return (
    <Wrapper id={a.id} label={label} hint={hint} error={error}>
      <div className="relative">
        <input {...rest} {...a} className={cn(control, "h-10", unit && "pr-14", className)} />
        {unit && <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-text-muted">{unit}</span>}
      </div>
    </Wrapper>
  );
}

export function Select({ label, hint, error, className, ...rest }: Base & ComponentProps<"select">) {
  const a = useField({ label, hint, error, id: rest.id });
  return (
    <Wrapper id={a.id} label={label} hint={hint} error={error}>
      <select {...rest} {...a} className={cn(control, "h-10", className)} />
    </Wrapper>
  );
}

export function Textarea({ label, hint, error, className, ...rest }: Base & ComponentProps<"textarea">) {
  const a = useField({ label, hint, error, id: rest.id });
  return (
    <Wrapper id={a.id} label={label} hint={hint} error={error}>
      <textarea rows={3} {...rest} {...a} className={cn(control, "py-2", className)} />
    </Wrapper>
  );
}

export function Checkbox({ label, className, ...rest }: ComponentProps<"input"> & { label: string }) {
  return (
    <label className={cn("flex min-h-10 items-center gap-3", className)}>
      <input type="checkbox" {...rest} className="size-5 accent-accent" />
      <span>{label}</span>
    </label>
  );
}
