import { tr, type Locale } from "@/i18n";
import Link from "next/link";
import type { ReactNode } from "react";
import type { FormResult } from "@/data/repository";

/** Club crest from our own server, or a neutral initials badge if none is available. */
export function Crest({
  src,
  name,
  size = 24,
  className = "",
}: {
  src: string | null;
  name: string;
  size?: number;
  className?: string;
}) {
  if (src) {
    return (
      // Plain <img>: static hosting, files are already small PNGs.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className={`shrink-0 object-contain ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  const initials = name
    .replace(/\b(FC|CF|AC|AS|SC|SV|SS|AFC|CD|RC|1\.)\b/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-surface-strong font-display font-bold text-muted ${className}`}
      style={{ width: size, height: size, fontSize: Math.max(9, size * 0.36) }}
    >
      {initials}
    </span>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const styles =
    variant === "primary"
      ? "bg-foreground text-inverse hover:opacity-85"
      : "bg-surface text-foreground hover:bg-surface-strong";
  return (
    <Link
      href={href}
      className={`inline-flex h-12 items-center justify-center rounded-2xl px-6 text-[15px] font-semibold transition ${styles}`}
    >
      {children}
    </Link>
  );
}

export function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-muted">
      {children}
    </span>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-sm font-semibold text-brand-ink">
      <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
      {children}
    </p>
  );
}

export function SectionHeading({
  id,
  title,
  aside,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <h2 id={id} className="font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">
        {title}
      </h2>
      {aside}
    </div>
  );
}

const FORM_STYLE: Record<FormResult, string> = {
  W: "bg-positive text-white",
  D: "bg-neutral text-white",
  L: "bg-negative text-white",
};
const FORM_LABEL: Record<Locale, Record<FormResult, string>> = {
  en: { W: "win", D: "draw", L: "loss" },
  de: { W: "Sieg", D: "Unentschieden", L: "Niederlage" },
  es: { W: "victoria", D: "empate", L: "derrota" },
};
/** Letters shown in the squares: W/D/L in English, S/U/N in German, V/E/D in Spanish. */
export const FORM_LETTER: Record<Locale, Record<FormResult, string>> = {
  en: { W: "W", D: "D", L: "L" },
  de: { W: "S", D: "U", L: "N" },
  es: { W: "V", D: "E", L: "D" },
};

/** Last results as small coloured squares, oldest first. */
export function FormGuide({ form, locale = "en" }: { form: FormResult[]; locale?: Locale }) {
  if (form.length === 0) return <span className="text-muted">·</span>;
  const labels = form.map((f) => FORM_LABEL[locale][f]).join(", ");
  return (
    <span
      className="inline-flex gap-1"
      aria-label={tr(
        locale,
        `Last ${form.length} results: ${labels}`,
        `Letzte ${form.length} Ergebnisse: ${labels}`,
        `Últimos ${form.length} resultados: ${labels}`,
      )}
    >
      {form.map((r, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold ${FORM_STYLE[r]}`}
        >
          {FORM_LETTER[locale][r]}
        </span>
      ))}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-surface p-5 sm:p-7 ${className}`}>{children}</div>;
}

/**
 * Column header with a short explanation. Pure CSS (hover, keyboard focus and tap on touch
 * devices), so the table stays a server component. The text is also exposed to screen readers.
 */
export function HeaderHint({
  label,
  hint,
  align = "left",
}: {
  label: ReactNode;
  hint: string;
  align?: "left" | "right";
}) {
  return (
    <span className="group inline-block sm:relative">
      <span
        tabIndex={0}
        className="cursor-help rounded-sm border-b border-dotted border-muted/70 outline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground"
      >
        {label}
      </span>
      <span
        role="tooltip"
        className={`pointer-events-none invisible absolute top-[3.25rem] right-3 left-3 z-20 rounded-2xl bg-foreground px-4 py-3 text-left text-xs font-normal normal-case tracking-normal text-background opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 sm:top-full sm:mt-2 sm:w-64 ${align === "right" ? "sm:right-0 sm:left-auto" : "sm:right-auto sm:left-0"}`}
      >
        {hint}
      </span>
    </span>
  );
}
