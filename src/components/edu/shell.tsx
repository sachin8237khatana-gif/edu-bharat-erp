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
import { PushToggle } from "./push-toggle";
import { UserButton } from "@/lib/auth/gates";
import { authClient } from "@/lib/auth/client";
import { markPasswordChanged } from "@/lib/edubharat/platform-api";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { t } from "@/lib/edubharat/i18n";
import type { Role } from "@/lib/edubharat/types";
import { Mark } from "./bits";
import { useCampus } from "./provider";
import { StudentDesk } from "./student";
import { DriverDesk, ParentDesk, PlatformDesk, SchoolDesk, TeacherDesk } from "./desks";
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
      { id: "more", label: "More", icon: "data" },
      { id: "daily", label: "Today", icon: "progress" },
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
      { id: "ask", label: "Ask", icon: "ai" },
      { id: "books", label: "Books", icon: "learn" },
      { id: "more", label: "More", icon: "data" },
      { id: "daily", label: "Today", icon: "progress" },
      { id: "profile", label: t(lang, "profile"), icon: "profile" },
    ];
  }
  if (role === "teacher") {
    return [
      { id: "today", label: t(lang, "today"), icon: "house" },
      { id: "class", label: t(lang, "class"), icon: "class" },
      { id: "homework", label: t(lang, "homework"), icon: "learn" },
      { id: "marks", label: t(lang, "marks"), icon: "marks" },
      { id: "books", label: "Books", icon: "learn" },
      { id: "ask", label: "Ask", icon: "ai" },
      { id: "daily", label: "Today", icon: "progress" },
    ];
  }
  if (role === "driver") {
    return [{ id: "bus", label: "Bus", icon: "schools" }];
  }
  if (role === "platform") {
    return [
      { id: "overview", label: t(lang, "overview"), icon: "progress" },
      { id: "schools", label: t(lang, "schools"), icon: "schools" },
      { id: "plans", label: t(lang, "plans"), icon: "plans" },
      { id: "safety", label: t(lang, "safety"), icon: "safety" },
      { id: "ai", label: t(lang, "gateway"), icon: "ai" },
      { id: "district", label: "District", icon: "progress" },
      { id: "support", label: "Support", icon: "messages" },
      { id: "content", label: "Books", icon: "learn" },
    ];
  }
  return [
    { id: "overview", label: t(lang, "overview"), icon: "progress" },
    { id: "people", label: t(lang, "people"), icon: "class" },
    { id: "admit", label: "Admissions", icon: "schools" },
    { id: "academics", label: t(lang, "academics"), icon: "learn" },
    { id: "fees", label: t(lang, "fees"), icon: "fees" },
    { id: "records", label: t(lang, "records"), icon: "marks" },
    { id: "print", label: t(lang, "print"), icon: "print" },
    { id: "data", label: t(lang, "data"), icon: "data" },
    { id: "papers", label: t(lang, "papers"), icon: "papers" },
    { id: "ops", label: t(lang, "operations"), icon: "schools" },
    { id: "ask", label: "Ask", icon: "ai" },
    { id: "gov", label: "UDISE", icon: "data" },
    { id: "more", label: "More", icon: "schools" },
    { id: "books", label: "Books", icon: "learn" },
    { id: "results", label: "Results", icon: "marks" },
    { id: "daily", label: "Today", icon: "progress" },
  ];
}

export function Shell({ section }: { section: string }) {
  const { ws, school, save, sync, queued } = useCampus();
  const lang = ws.profile.language;
  const items = itemsFor(ws.profile.activeRole, lang);
  const current = items.some((item) => item.id === section) ? section : (items[0]?.id ?? "home");

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="no-print sticky top-0 z-30 bg-navy text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Mark className="h-9 w-9" />
          <div className="min-w-0">
            <p className="font-display text-lg leading-none">Edu Bharat</p>
            <p className="truncate text-xs text-white/70">
              {school ? `${school.appDisplayName || school.name}${school.orgCode ? ` · ${formatOrgCode(school.orgCode)}` : ""}` : "No campus yet"}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <select
              aria-label="Workspace"
              value={ws.profile.activeRole}
              onChange={(event) => void save({ type: "profile", activeRole: event.target.value as Role })}
              className="min-h-11 rounded-full border border-white/25 bg-white/10 px-3 text-sm text-white"
            >
              {ws.roles.map((role) => (
                <option key={role} value={role} className="text-ink">
                  {role}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="min-h-11 rounded-full border border-white/25 px-3 text-sm"
              onClick={() => void save({ type: "profile", language: lang === "en" ? "hi" : "en" })}
            >
              {lang === "en" ? "हिंदी" : "English"}
            </button>
            <PushToggle />
            <button
              type="button"
              className="hidden min-h-11 rounded-full border border-white/25 px-3 text-sm sm:inline-flex sm:items-center"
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
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 shadow-[0_-8px_24px_-16px_rgba(20,33,61,0.6)] backdrop-blur md:hidden">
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
  const [nextPassword, setNextPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const role = ws.profile.activeRole;
  if (!ws.schools.length && role !== "platform") {
    return (
      <div className="mx-auto max-w-lg">
        <p className="font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">Not linked yet</p>
        <h1 className="mt-2 font-display text-4xl">This account is not on a live school</h1>
        <p className="mt-2 text-muted">Schools are opened by the platform admin. If you already have an invite, paste it. Otherwise sign in again with the Organization ID.</p>
        <form className="mt-5 rounded-3xl border border-line bg-surface p-4" onSubmit={(event) => { event.preventDefault(); void save({ type: "invite.accept", code: code.trim() }); }}>
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Invite code" className="min-h-11 w-full rounded-2xl border border-line bg-bg px-3" />
          <button type="submit" className="mt-3 min-h-11 rounded-full bg-green px-4 text-sm text-green-ink">Use invite</button>
        </form>
        <a href="/login" className="mt-4 inline-flex min-h-11 items-center text-green">Enter an Organization ID</a>
      </div>
    );
  }
  return (
    <div>
      {ws.profile.mustChangePassword ? (
        <form
          className="mb-4 rounded-3xl border border-line bg-mint p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void authClient.$fetch("/change-password", {
              method: "POST",
              body: { currentPassword, newPassword: nextPassword, revokeOtherSessions: true },
            }).then(async (result) => {
              if (result.error) throw new Error(result.error.message || "Could not change the password");
              await markPasswordChanged();
              window.location.assign("/app");
            }).catch((error: unknown) => {
              window.alert(error instanceof Error ? error.message : "Could not change the password");
            });
          }}
        >
          <p className="font-display text-2xl">Set your own password</p>
          <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="Temporary password" className="mt-3 min-h-11 w-full rounded-2xl border border-line bg-bg px-3" />
          <input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} placeholder="New password, at least 8 characters" className="mt-2 min-h-11 w-full rounded-2xl border border-line bg-bg px-3" />
          <button type="submit" className="mt-3 min-h-11 rounded-full bg-navy px-4 text-sm text-white">Save password</button>
        </form>
      ) : null}
      {role === "student" ? <StudentDesk section={section} /> : null}
      {role === "parent" ? <ParentDesk section={section} /> : null}
      {role === "teacher" ? <TeacherDesk section={section} /> : null}
      {role === "driver" ? <DriverDesk /> : null}
      {role === "platform" ? <PlatformDesk section={section} /> : null}
      {role === "school" ? <SchoolDesk section={section} /> : null}
    </div>
  );
}
