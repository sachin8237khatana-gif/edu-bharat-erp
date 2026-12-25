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
      ? "bg-green text-green-ink shadow-sm"
      : kind === "line"
        ? "border border-line bg-surface text-ink shadow-sm"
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
  return <section className={`rounded-card border border-line bg-surface p-4 shadow-[0_10px_30px_-18px_rgba(20,33,61,0.45)] ${className}`}>{children}</section>;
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
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Edu Bharat">
      <rect width="32" height="32" rx="8" fill="#145A41" />
      <path fill="#F7F4EC" d="M5.5 12.2h9.2c.9 2.4.9 5.2 0 8.2H5.5c.6-2.6.6-5.6 0-8.2z" />
      <path fill="#F7F4EC" d="M26.5 12.2h-9.2c-.9 2.4-.9 5.2 0 8.2h9.2c-.6-2.6-.6-5.6 0-8.2z" />
      <rect x="15.15" y="11.2" width="1.7" height="10.4" rx="0.6" fill="#C57B37" />
      <circle cx="16" cy="8.2" r="1.35" fill="#C57B37" />
    </svg>
  );
}
