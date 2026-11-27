import type { CSSProperties, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { AlertTriangle, CheckCircle2, Info, LoaderCircle } from "lucide-react";

/* Shared primitives of the design system. Pages compose these instead of
 * hand-rolling their own styled elements so tokens stay centralised. */

const RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 focus:ring-2 focus:ring-brand-200 focus:border-brand-400";

export function Button({
  children,
  onClick,
  type = "button",
  variant = "primary",
  disabled,
  className = "",
  title,
  loading,
  size = "md",
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  variant?: "primary" | "ghost" | "danger" | "subtle" | "accent";
  disabled?: boolean;
  className?: string;
  title?: string;
  loading?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed select-none";
  const sizes: Record<string, string> = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-5 py-3 text-base",
  };
  const styles: Record<string, string> = {
    primary: "bg-brand-700 text-white hover:bg-brand-800 active:bg-brand-900 shadow-sm",
    accent: "bg-accent-500 text-ink-950 hover:bg-accent-400 active:bg-accent-600 shadow-sm",
    ghost: "bg-white text-ink-700 border border-ink-200 hover:bg-ink-50 hover:border-ink-300",
    danger: "bg-danger-700 text-white hover:bg-danger-500 active:bg-danger-700 shadow-sm",
    subtle: "bg-brand-50 text-brand-700 hover:bg-brand-100",
  };
  return (
    <button
      type={type}
      title={title}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${base} ${sizes[size]} ${styles[variant]} ${className}`}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Card({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`bg-white rounded-2xl border border-ink-200 shadow-card p-5 ${className}`} style={style}>
      {children}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
  error,
  required,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  error?: string;
  required?: boolean;
}) {
  return (
    <label className="block mb-3">
      <span className="block text-sm font-semibold text-ink-800 mb-1">
        {label}
        {required && <span className="text-danger-700 mr-1" aria-hidden>*</span>}
        {required && <span className="sr-only">(ضروری)</span>}
      </span>
      {hint && <span className="block text-xs text-ink-500 mb-1.5 leading-5">{hint}</span>}
      {children}
      {error && (
        <span role="alert" className="flex items-center gap-1.5 text-xs text-danger-700 mt-1.5">
          <AlertTriangle size={13} aria-hidden />
          {error}
        </span>
      )}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl border border-ink-300 px-3 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 outline-none bg-white transition-colors";

export function Input({ invalid, ...props }: InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return (
    <input
      {...props}
      aria-invalid={invalid || undefined}
      className={`${inputCls} ${RING} ${invalid ? "border-danger-500" : ""} ${props.className ?? ""}`}
    />
  );
}

export function Textarea({ invalid, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  return (
    <textarea
      {...props}
      aria-invalid={invalid || undefined}
      className={`${inputCls} ${RING} ${invalid ? "border-danger-500" : ""} ${props.className ?? ""}`}
    />
  );
}

export function Select({ invalid, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return (
    <select
      {...props}
      aria-invalid={invalid || undefined}
      className={`${inputCls} ${RING} ${invalid ? "border-danger-500" : ""} ${props.className ?? ""}`}
    />
  );
}

export function Spinner({ label = "بارگذاری…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-16 text-ink-400 gap-3" role="status" aria-label={label}>
      <LoaderCircle size={22} className="animate-spin" aria-hidden />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-ink-100 ${className}`} aria-hidden />;
}

export function Banner({ tone = "info", children, className = "" }: { tone?: "info" | "error" | "ok" | "warn"; children: ReactNode; className?: string }) {
  const styles: Record<string, string> = {
    info: "bg-brand-50 text-brand-800 border-brand-200",
    error: "bg-danger-50 text-danger-700 border-danger-500/30",
    ok: "bg-ok-50 text-ok-700 border-ok-500/30",
    warn: "bg-accent-50 text-accent-700 border-accent-200",
  };
  const icons: Record<string, ReactNode> = {
    info: <Info size={16} aria-hidden />,
    error: <AlertTriangle size={16} aria-hidden />,
    ok: <CheckCircle2 size={16} aria-hidden />,
    warn: <AlertTriangle size={16} aria-hidden />,
  };
  return (
    <div className={`rounded-xl border p-3 text-sm flex items-start gap-2 ${styles[tone]} ${className}`} role={tone === "error" ? "alert" : "status"}>
      <span className="mt-0.5 shrink-0">{icons[tone]}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "green" | "amber" | "blue" | "red" | "brand";
}) {
  const styles: Record<string, string> = {
    neutral: "bg-ink-100 text-ink-600",
    green: "bg-ok-50 text-ok-700 border border-ok-500/30",
    amber: "bg-accent-50 text-accent-700 border border-accent-200",
    blue: "bg-brand-50 text-brand-700 border border-brand-200",
    red: "bg-danger-50 text-danger-700 border border-danger-500/30",
    brand: "bg-brand-700 text-white",
  };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[tone]}`}>{children}</span>;
}

export function EmptyState({ icon, title, desc, action }: { icon: ReactNode; title: string; desc: string; action?: ReactNode }) {
  return (
    <div className="text-center py-14 px-6">
      <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto mb-4">{icon}</div>
      <h3 className="font-bold text-lg mb-1.5">{title}</h3>
      <p className="text-sm text-ink-500 max-w-sm mx-auto leading-7">{desc}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
