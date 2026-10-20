import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
  const styles = {
    primary: 'bg-[var(--color-leaf)] text-white hover:bg-[var(--color-leaf-light)]',
    secondary: 'bg-white text-[var(--color-leaf)] border border-[var(--color-leaf)]/30 hover:border-[var(--color-leaf)]',
    water: 'bg-[var(--color-water)] text-white hover:bg-[var(--color-water-light)]',
  };
  return (
    <button className={`${base} ${styles[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-[var(--color-ink)]/85 mb-1.5">{label}</span>
      {children}
      {hint && <span className="block text-xs text-[var(--color-ink)]/50 mt-1">{hint}</span>}
    </label>
  );
}

export function inputClass(extra = '') {
  return `w-full rounded-lg border border-[var(--color-soil-light)]/40 bg-white px-3 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/35 focus:border-[var(--color-water)] outline-none ${extra}`;
}

export function Banner({ kind = 'error', children }) {
  const map = {
    error: { icon: AlertTriangle, cls: 'bg-[var(--color-error)]/10 text-[var(--color-error)] border-[var(--color-error)]/25' },
    success: { icon: CheckCircle2, cls: 'bg-[var(--color-leaf)]/10 text-[var(--color-leaf)] border-[var(--color-leaf)]/25' },
    loading: { icon: Loader2, cls: 'bg-[var(--color-water)]/10 text-[var(--color-water)] border-[var(--color-water)]/25' },
  };
  const { icon: Icon, cls } = map[kind];
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${cls}`}>
      <Icon size={17} className={`shrink-0 mt-0.5 ${kind === 'loading' ? 'animate-spin' : ''}`} />
      <div>{children}</div>
    </div>
  );
}

export function Card({ children, className = '' }) {
  return (
    <div className={`rounded-2xl bg-white border border-[var(--color-soil-light)]/25 shadow-sm ${className}`}>
      {children}
    </div>
  );
}
