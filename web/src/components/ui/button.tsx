import { LoaderCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "./cn";

const variants = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover",
  secondary: "border border-border-input bg-surface text-text hover:bg-surface-muted",
  ghost: "text-accent hover:bg-accent-soft",
  danger: "bg-danger text-on-accent hover:brightness-90",
};
const sizes = { sm: "h-8 px-2 text-sm", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-base" };

type Props = ComponentProps<"button"> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  loading?: boolean;
};

export function Button({ variant = "primary", size = "md", loading, disabled, className, children, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md whitespace-nowrap font-semibold transition-colors duration-(--duration-fast) disabled:cursor-not-allowed disabled:opacity-55",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

// El nombre accesible es obligatorio: el botón solo muestra un icono.
export function IconButton({ label, className, children, ...rest }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text disabled:opacity-55", className)}
      {...rest}
    >
      {children}
    </button>
  );
}
