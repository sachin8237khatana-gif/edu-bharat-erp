import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";
import { inr } from "@/lib/edubharat/domain";

export function rupees(paise: number) {
  return inr(paise);
}

export function Btn({
  kind = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: "primary" | "line" | "ghost" }) {
  const look =
    kind === "primary"
      ? "bg-green text-green-ink"
      : kind === "line"
        ? "border border-line bg-surface text-ink"
        : "text-ink";
  return (
    <button
      {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition hover:opacity-90 disabled:opacity-50 ${look} ${className}`}
    />
  );
}

export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <input
        {...props}
        className="mt-1 w-full min-h-11 rounded-2xl border border-line bg-bg px-3 text-ink outline-none focus-visible:outline-2 focus-visible:outline-green"
      />
    </label>
  );
}

export function Area({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <textarea
        {...props}
        className="mt-1 min-h-24 w-full rounded-2xl border border-line bg-bg px-3 py-2 text-ink outline-none focus-visible:outline-2 focus-visible:outline-green"
      />
    </label>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line bg-surface p-4 ${className}`}>{children}</section>;
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? <p className="text-xs tracking-wide text-marigold uppercase">{eyebrow}</p> : null}
        <h1 className="font-display text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Monogram({ name }: { name: string }) {
  const letters = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return (
    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-green/15 font-display text-lg text-green">
      {letters}
    </div>
  );
}

export function Mark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="14" style={{ fill: "var(--green)" }} />
      <path d="M14 16.5h20v3H24.8V34h-3.2V19.5H14v-3Z" style={{ fill: "var(--green-ink)" }} />
      <path d="M16 33.5h16" style={{ stroke: "var(--marigold)" }} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
