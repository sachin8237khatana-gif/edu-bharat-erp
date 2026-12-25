import { ChevronDown } from "lucide-react";
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { inr } from "@/lib/edubharat/domain";

export function rupees(paise: number) {
  return inr(paise);
}

const field = "mt-1 w-full rounded-xl border border-line bg-sunk px-3 text-ink";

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
        : "text-blue";
  return (
    <button
      {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-[0.95rem] font-semibold transition active:scale-[0.97] disabled:opacity-45 disabled:active:scale-100 ${look} ${className}`}
    />
  );
}

export function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <input {...props} className={`${field} min-h-11`} />
    </label>
  );
}

export function Area({ label, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <textarea {...props} className={`${field} min-h-24 py-2`} />
    </label>
  );
}

export function Pick({ label, items, value, onChange }: { label: string; items: readonly (readonly [string, string])[]; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={`${field} min-h-11`}>
        {items.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  );
}

export function Check({ label, on, onChange }: { label: ReactNode; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} />
      <span className="leading-tight">{label}</span>
    </label>
  );
}

/** A photo strip with the page's name on it. The photo is decoration, so a slow network still shows the words. */
export function PhotoHead({ photo, title, children }: { photo: string; title: string; children?: ReactNode }) {
  return (
    <header className="relative -mx-4 -mt-4 mb-4 overflow-hidden bg-cover-deep text-white md:mx-0 md:mt-0 md:rounded-card">
      <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <span aria-hidden className="absolute inset-0 bg-linear-to-t from-[#0c3a2a] via-[#0c3a2a]/60 to-transparent" />
      <div className="relative px-4 pt-20 pb-4 md:px-6">
        <h1 className="text-[1.75rem] leading-tight">{title}</h1>
        {children ? <div className="mt-1 max-w-xl text-white/95">{children}</div> : null}
      </div>
    </header>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card bg-surface p-4 shadow-lift ${className}`}>{children}</section>;
}

/** A section that opens in place, so a long desk reads as a short list first. Its form keeps what was typed when closed. */
export function Fold({ title, hint, open = false, children }: { title: string; hint?: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group mt-3 rounded-card bg-surface shadow-lift">
      <summary className="flex min-h-14 items-center gap-3 rounded-card px-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-tight font-semibold">{title}</span>
          {hint ? <span className="block text-sm text-muted">{hint}</span> : null}
        </span>
        <ChevronDown aria-hidden className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[1.75rem] leading-tight">{title}</h1>
        {eyebrow ? <p className="text-sm text-muted">{eyebrow}</p> : null}
      </div>
      {children}
    </div>
  );
}

export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mt-6 mb-2 flex min-h-8 items-center justify-between gap-3">
      <h2 className="text-lg">{title}</h2>
      {children}
    </div>
  );
}

export type Tone = "green" | "red" | "yellow" | "blue" | "plain";

const tones: Record<Tone, string> = {
  green: "bg-mint text-green",
  red: "bg-red-tint text-berry",
  yellow: "bg-yellow-tint text-marigold",
  blue: "bg-blue-tint text-blue",
  plain: "bg-sunk text-muted",
};

/** One ink per meaning. Anything not listed stays plain. */
export function toneOf(status: string): Tone {
  const value = status.toLowerCase();
  if (["present", "paid", "accepted", "verified", "approved", "sent", "active", "live", "done"].includes(value)) return "green";
  if (["absent", "rejected", "failed", "suspended", "overdue", "due"].includes(value)) return "red";
  if (["late", "pending", "submitted", "waiting", "returned", "trial", "open", "documents"].includes(value)) return "yellow";
  return "plain";
}

export function Badge({ children, tone = "plain" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`inline-block shrink-0 rounded-md px-2 py-0.5 text-sm font-semibold first-letter:uppercase ${tones[tone]}`}>{children}</span>;
}

export function Stat({ label, value, tone = "plain", onClick }: { label: string; value: ReactNode; tone?: Tone; onClick?: () => void }) {
  const text = { green: "text-green", red: "text-berry", yellow: "text-marigold", blue: "text-blue", plain: "text-ink" }[tone];
  const body = (
    <>
      <span className={`block text-[1.6rem] leading-none font-bold tabular-nums ${text}`}>{value}</span>
      <span className="mt-1 block text-sm leading-tight text-muted">{label}</span>
    </>
  );
  const look = "flex flex-col items-start rounded-card bg-surface p-3 text-left shadow-lift";
  return onClick ? <button type="button" onClick={onClick} className={`${look} transition active:scale-[0.98]`}>{body}</button> : <div className={look}>{body}</div>;
}

export function Tabs<T extends string>({ items, value, onChange }: { items: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
  const row = useRef<HTMLDivElement>(null);
  // Class 10 starts off screen on a phone. Bring the chosen tab to the middle of the row.
  useEffect(() => {
    const picked = row.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row.current && picked) row.current.scrollLeft = picked.offsetLeft - (row.current.clientWidth - picked.clientWidth) / 2;
  }, [value, items.length]);
  return (
    <div ref={row} className="no-bar relative -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 py-1" role="tablist">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`min-h-11 shrink-0 rounded-xl px-4 text-[0.95rem] font-semibold transition active:scale-[0.97] ${value === id ? "border border-navy bg-navy text-white" : "border border-line bg-surface text-muted"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
      <p>{children}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Waiting({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="animate-pulse space-y-3">
      <div className="h-8 w-40 rounded-lg bg-line" />
      <div className="h-28 rounded-card bg-line/70" />
      <div className="h-28 rounded-card bg-line/70" />
    </div>
  );
}

const subjectColors: [RegExp, string][] = [
  [/math|ganit|गणित/i, "#2549c9"],
  [/science|vigyan|physics|विज्ञान/i, "#14694b"],
  [/hindi|हिंदी|हिन्दी/i, "#b4491a"],
  [/english|अंग्रेज/i, "#6a37b0"],
  [/social|history|geography|sst|civics|सामाजिक/i, "#8a5a00"],
  [/sanskrit|संस्कृत/i, "#a3245f"],
  [/chem/i, "#0b7285"],
  [/bio|environment|evs/i, "#3b7a1a"],
];
const spare = ["#2549c9", "#14694b", "#b4491a", "#6a37b0", "#0b7285", "#a3245f"];

/** Every subject keeps one cover colour, the way a child covers notebooks. White text is readable on all of them. */
export function subjectColor(subject: string) {
  const known = subjectColors.find(([pattern]) => pattern.test(subject));
  if (known) return known[1];
  let sum = 0;
  for (const char of subject) sum += char.codePointAt(0) ?? 0;
  return spare[sum % spare.length] ?? spare[0]!;
}

/** "2026-12-27" reads as "27 Dec" on a phone. */
export function shortDay(day: string, hi = false) {
  const date = new Date(`${day.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? day : date.toLocaleDateString(hi ? "hi-IN" : "en-IN", { day: "numeric", month: "short" });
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
    <div aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-tint font-semibold text-blue">
      {letters}
    </div>
  );
}

/** The first screen: the school's own photo under a green cover, with a notebook label that says whose desk this is. */
export function Cover({ lines, photo = "/photos/classroom.webp", children }: { lines: [string, string][]; photo?: string; children?: ReactNode }) {
  return (
    <section className="relative -mx-4 -mt-4 mb-4 overflow-hidden bg-cover px-4 pt-14 pb-5 text-white md:mx-0 md:mt-0 md:rounded-card md:px-6">
      <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <span aria-hidden className="absolute inset-0 bg-linear-to-t from-cover via-cover/70 to-cover/20" />
      <dl className="notebook-label relative mx-auto grid max-w-xl grid-cols-2 gap-x-4 px-6 pt-4 pb-5">
        {lines.map(([label, value], index) => (
          <div key={label} className={`flex min-w-0 items-baseline gap-2 border-b border-[#9fb0dd] pt-2 pb-0.5 ${index === 0 || value.length > 14 ? "col-span-2" : ""}`}>
            <dt className="shrink-0 text-sm text-[#56617f]">{label}</dt>
            <dd className={`min-w-0 flex-1 truncate font-semibold ${index === 0 ? "text-xl" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {children ? <div className="relative">{children}</div> : null}
    </section>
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
