import {
  BookOpen,
  Building2,
  ChartNoAxesColumn,
  ClipboardCheck,
  FolderOpen,
  GraduationCap,
  House,
  IndianRupee,
  Megaphone,
  MessagesSquare,
  Printer,
  Shield,
  Sparkles,
  Table2,
  UserRound,
  Users,
} from "lucide-react";
import { useState } from "react";
import { UserButton } from "@/lib/auth/gates";
import { t } from "@/lib/edubharat/i18n";
import type { Role } from "@/lib/edubharat/types";
import { Mark } from "./bits";
import { useCampus } from "./provider";
import { StudentDesk } from "./student";
import { ParentDesk, PlatformDesk, SchoolDesk, TeacherDesk } from "./desks";
import { CommandCenter } from "./command-center";

const icons = {
  house: House,
  learn: BookOpen,
  ai: Sparkles,
  progress: ChartNoAxesColumn,
  profile: UserRound,
  fees: IndianRupee,
  messages: MessagesSquare,
  notices: Megaphone,
  class: Users,
  marks: ClipboardCheck,
  schools: Building2,
  plans: GraduationCap,
  safety: Shield,
  papers: FolderOpen,
  data: Table2,
  print: Printer,
};

type Item = { id: string; label: string; icon: keyof typeof icons };

function itemsFor(role: Role, lang: "en" | "hi"): Item[] {
  if (role === "student") {
    return [
      { id: "home", label: t(lang, "home"), icon: "house" },
      { id: "learn", label: t(lang, "learn"), icon: "learn" },
      { id: "ai", label: t(lang, "ai"), icon: "ai" },
      { id: "progress", label: t(lang, "progress"), icon: "progress" },
      { id: "papers", label: t(lang, "papers"), icon: "papers" },
      { id: "profile", label: t(lang, "profile"), icon: "profile" },
    ];
  }
  if (role === "parent") {
    return [
      { id: "home", label: t(lang, "home"), icon: "house" },
      { id: "fees", label: t(lang, "fees"), icon: "fees" },
      { id: "messages", label: t(lang, "messages"), icon: "messages" },
      { id: "notices", label: t(lang, "notices"), icon: "notices" },
      { id: "papers", label: t(lang, "papers"), icon: "papers" },
      { id: "profile", label: t(lang, "profile"), icon: "profile" },
    ];
  }
  if (role === "teacher") {
    return [
      { id: "today", label: t(lang, "today"), icon: "house" },
      { id: "class", label: t(lang, "class"), icon: "class" },
      { id: "homework", label: t(lang, "homework"), icon: "learn" },
      { id: "marks", label: t(lang, "marks"), icon: "marks" },
    ];
  }
  if (role === "platform") {
    return [
      { id: "overview", label: t(lang, "overview"), icon: "progress" },
      { id: "schools", label: t(lang, "schools"), icon: "schools" },
      { id: "plans", label: t(lang, "plans"), icon: "plans" },
      { id: "safety", label: t(lang, "safety"), icon: "safety" },
      { id: "ai", label: t(lang, "gateway"), icon: "ai" },
    ];
  }
  return [
    { id: "overview", label: t(lang, "overview"), icon: "progress" },
    { id: "people", label: t(lang, "people"), icon: "class" },
    { id: "academics", label: t(lang, "academics"), icon: "learn" },
    { id: "fees", label: t(lang, "fees"), icon: "fees" },
    { id: "records", label: t(lang, "records"), icon: "marks" },
    { id: "print", label: t(lang, "print"), icon: "print" },
    { id: "data", label: t(lang, "data"), icon: "data" },
    { id: "papers", label: t(lang, "papers"), icon: "papers" },
    { id: "ops", label: t(lang, "operations"), icon: "schools" },
  ];
}

export function Shell({ section }: { section: string }) {
  const { ws, school, save, sync, queued } = useCampus();
  const lang = ws.profile.language;
  const items = itemsFor(ws.profile.activeRole, lang);
  const current = items.some((item) => item.id === section) ? section : (items[0]?.id ?? "home");

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Mark className="h-9 w-9" />
          <div className="min-w-0">
            <p className="font-display text-lg leading-none">Edu Bharat</p>
            <p className="truncate text-xs text-muted">
              {school ? `${school.appDisplayName || school.name}${school.orgCode ? ` · ${school.orgCode}` : ""}` : "No campus yet"}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <select
              aria-label="Workspace"
              value={ws.profile.activeRole}
              onChange={(event) => void save({ type: "profile", activeRole: event.target.value as Role })}
              className="min-h-11 rounded-full border border-line bg-surface px-3 text-sm"
            >
              {ws.roles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="min-h-11 rounded-full border border-line px-3 text-sm"
              onClick={() => void save({ type: "profile", language: lang === "en" ? "hi" : "en" })}
            >
              {lang === "en" ? "हिंदी" : "English"}
            </button>
            <button
              type="button"
              className="hidden min-h-11 rounded-full border border-line px-3 text-sm sm:inline-flex sm:items-center"
              onClick={() => void save({ type: "profile", theme: ws.profile.theme === "dark" ? "light" : "dark" })}
            >
              {ws.profile.theme === "dark" ? t(lang, "light") : t(lang, "dark")}
            </button>
            <UserButton />
          </div>
        </div>
      </header>
      {school?.status === "trial" && school.trialEndsOn ? (
        <p className="border-b border-line bg-surface px-4 py-2 text-center text-sm">
          {school.trialEndsOn < ws.today
            ? `Trial ended on ${school.trialEndsOn}. New records are paused.`
            : `Trial open until ${school.trialEndsOn}.`}
        </p>
      ) : null}
      <div className="mx-auto flex max-w-7xl">
        <aside className="no-print hidden w-52 shrink-0 p-4 md:block">
          <Nav items={items} current={current} />
          <p className="mt-6 px-3 text-xs text-muted">
            {sync === "queued" ? `${t(lang, "waiting")} (${queued})` : sync === "saved" ? t(lang, "savedCopy") : t(lang, "synced")}
          </p>
        </aside>
        <main className="min-w-0 flex-1 px-4 pb-28 pt-5 md:pb-12">
          <CommandCenter section={current} />
          <Desk section={current} />
        </main>
      </div>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:hidden">
        <div className="flex overflow-x-auto">
          {items.map((item) => (
            <NavButton key={item.id} item={item} current={current} />
          ))}
        </div>
      </nav>
    </div>
  );
}

function Nav({ items, current }: { items: Item[]; current: string }) {
  return (
    <div className="flex flex-col gap-1">
      {items.map((item) => (
        <NavButton key={item.id} item={item} current={current} wide />
      ))}
    </div>
  );
}

function NavButton({ item, current, wide = false }: { item: Item; current: string; wide?: boolean }) {
  const { setSection } = useCampus();
  const Icon = icons[item.icon];
  const on = item.id === current;
  return (
    <button
      type="button"
      onClick={() => setSection(item.id)}
      className={`flex min-h-11 items-center gap-2 px-3 text-sm ${wide ? "rounded-full" : "min-w-16 flex-1 flex-col justify-center gap-0.5 py-2 text-xs"} ${on ? "bg-green text-green-ink" : "text-muted"}`}
    >
      <Icon className="h-4 w-4" />
      {item.label}
    </button>
  );
}

function Desk({ section }: { section: string }) {
  const { ws, save } = useCampus();
  const [code, setCode] = useState("");
  const role = ws.profile.activeRole;
  if (!ws.schools.length && role !== "platform") {
    return (
      <div className="mx-auto max-w-lg">
        <p className="font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">Start here</p>
        <h1 className="mt-2 font-display text-4xl">Do one of these two things</h1>
        <p className="mt-2 text-muted">Pehle yeh tay karo: aap school khol rahe ho, ya kisi school ka code lekar aa rahe ho.</p>
        <div className="mt-5 grid gap-3">
          <a href="/register" className="rounded-3xl border border-line bg-surface p-4">
            <p className="font-display text-2xl">1. This is my school</p>
            <p className="mt-1 text-sm text-muted">Register the campus. You will get a 6-digit organization ID.</p>
          </a>
          <form
            className="rounded-3xl border border-line bg-mint p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void save({ type: "invite.accept", code: code.trim() });
            }}
          >
            <p className="font-display text-2xl">2. My school sent a code</p>
            <p className="mt-1 text-sm text-muted">Parent, student, or teacher. The code works once and opens only your child or your class job.</p>
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="Invite code"
              className="mt-3 min-h-11 w-full rounded-2xl border border-line bg-bg px-3"
            />
            <button type="submit" className="mt-3 min-h-11 rounded-full bg-green px-4 text-sm text-green-ink">Open my campus</button>
          </form>
        </div>
      </div>
    );
  }
  if (role === "student") return <StudentDesk section={section} />;
  if (role === "parent") return <ParentDesk section={section} />;
  if (role === "teacher") return <TeacherDesk section={section} />;
  if (role === "platform") return <PlatformDesk section={section} />;
  return <SchoolDesk section={section} />;
}
