import { Bell, ChevronRight, LayoutGrid, LogOut, Moon, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { PushToggle } from "./push-toggle";
import { authEnabled, signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { t } from "@/lib/edubharat/i18n";
import { isSmall } from "@/lib/edubharat/power";
import { waTick } from "@/lib/edubharat/whatsapp-api";
import type { Role } from "@/lib/edubharat/types";
import { Empty, Fold, IconTile, Mark, OpenSection } from "./bits";
import { PasswordForm } from "./password";
import { reportTick } from "@/lib/edubharat/insight-api";
import { warmDesks } from "./later";
import { useCampus } from "./provider";
import { DemoStrip } from "./demo-guide";
import { Sheet } from "./sheet";
import { groupsFor, hueOf, roleName, type Group, type Item } from "./nav";
import { StudentDesk } from "./student";
import { DriverDesk, ParentDesk, PlatformDesk, SchoolDesk, TeacherDesk } from "./desks";
import { tr, trNote, useWords } from "./words";
import { LangSwitch } from "./public";

export function Shell({ section }: { section: string }) {
  const { ws, school, learner, sync, queued, setLang } = useCampus();
  const lang = ws.profile.language;
  useWords(lang);
  const groups = groupsFor(ws.profile.activeRole, lang, { off: ws.offFeatures, small: isSmall(learner?.classLabel ?? "") });
  const items = groups.flatMap((group) => group.items);
  const current = items.some((item) => item.id === section) ? section : (items[0]?.id ?? "home");
  const Here = items.find((item) => item.id === current)?.icon;
  const bar = items.length > 5 ? items.slice(0, 4) : items;
  const [menu, setMenu] = useState(false);
  const name = school && ws.profile.activeRole !== "platform" ? school.appDisplayName || school.name : "Edu Bharat";

  // Any open staff screen wakes the WhatsApp line, so a waiting message does not depend on one phone.
  const staff = ws.profile.activeRole === "teacher" || ws.profile.activeRole === "school";
  const schoolId = school?.id;
  useEffect(() => {
    if (!staff || !schoolId || (ws.offFeatures ?? []).includes("whatsapp")) return;
    const wake = () => { if (document.visibilityState === "visible" && navigator.onLine) void waTick({ data: { schoolId } }).catch(() => undefined); };
    const first = setTimeout(wake, 4000);
    const timer = setInterval(wake, 130_000);
    return () => { clearTimeout(first); clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff, schoolId]);

  // The evening and monthly reports are written by any open staff screen when the clock job has not done it.
  useEffect(() => {
    if (!staff || !schoolId) return;
    const wake = () => { if (document.visibilityState === "visible" && navigator.onLine) void reportTick({ data: { schoolId } }).catch(() => undefined); };
    const first = setTimeout(wake, 9000);
    const timer = setInterval(wake, 900_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [staff, schoolId]);

  useEffect(() => { const timer = setTimeout(() => void warmDesks(), 2500); return () => clearTimeout(timer); }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [current, ws.profile.activeRole]);

  return (
    <div lang={lang} className="min-h-dvh bg-bg text-ink">
      <header className="no-print sticky top-0 z-30 bg-cover pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <Mark className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-white/30" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[1.05rem] leading-tight font-semibold">{name}</p>
            <p className="truncate text-sm leading-tight text-white/80">{roleName(ws.profile.activeRole, lang)}</p>
          </div>
          <button type="button" lang={lang === "hi" ? "en" : "hi"} aria-label={lang === "hi" ? "Use English" : "हिंदी में देखें"} onClick={() => setLang(lang === "hi" ? "en" : "hi")} className="min-h-10 shrink-0 rounded-full border border-white/45 px-3 text-[0.95rem] font-semibold transition active:scale-[0.95]">{lang === "hi" ? "EN" : "हिं"}</button>
          <Inbox />
          <Account />
        </div>
      </header>
      {sync !== "synced" ? (
        <p role="status" className="bg-yellow-tint px-4 py-1.5 text-center text-sm font-medium text-marigold">
          {sync === "queued" ? `${t(lang, "waiting")} (${queued})` : t(lang, "savedCopy")}
        </p>
      ) : null}
      {school?.status === "trial" && school.trialEndsOn ? (
        <p className="bg-yellow-tint px-4 py-1.5 text-center text-sm text-marigold">
          {school.trialEndsOn < ws.today ? tr("Trial ended on {0}. New records are paused.", school.trialEndsOn) : tr("Trial open until {0}.", school.trialEndsOn)}
        </p>
      ) : null}
      {school?.demo && ws.profile.activeRole !== "platform" ? <DemoStrip home={current === items[0]?.id} /> : null}
      <div className="mx-auto flex max-w-7xl">
        <aside className="no-print sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-64 shrink-0 overflow-y-auto p-4 md:block">
          <SideNav groups={groups} current={current} />
        </aside>
        <main className="min-w-0 flex-1 px-4 pt-4 pb-28 md:pb-12">
          <OpenSection.Provider value={Here ? { icon: Here, hue: hueOf(current) } : null}><Desk section={current} /></OpenSection.Provider>
        </main>
      </div>
      <nav aria-label={tr("Main")} className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid" style={{ gridTemplateColumns: `repeat(${bar.length + (items.length > bar.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {bar.map((item) => <BarButton key={item.id} item={item} on={item.id === current} />)}
          {items.length > bar.length ? (
            <BarShape icon={<LayoutGrid className="h-[1.35rem] w-[1.35rem]" />} label={lang === "hi" ? "मेन्यू" : "Menu"} on={!bar.some((item) => item.id === current)} onClick={() => setMenu(true)} />
          ) : null}
        </div>
      </nav>
      <Sheet open={menu} onOpenChange={setMenu} title={lang === "hi" ? "मेन्यू" : "Menu"}>
        <MenuGrid groups={groups} current={current} onPick={() => setMenu(false)} />
      </Sheet>
    </div>
  );
}

function BarShape({ icon, label, on, onClick }: { icon: ReactNode; label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-current={on ? "page" : undefined} onClick={onClick} className={`flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 ${on ? "text-green" : "text-muted"}`}>
      <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${on ? "bg-green text-green-ink" : ""}`}>{icon}</span>
      <span className="max-w-full truncate px-0.5 text-[0.8rem] leading-[1.45] font-semibold">{label}</span>
    </button>
  );
}

function BarButton({ item, on }: { item: Item; on: boolean }) {
  const { setSection } = useCampus();
  const Icon = item.icon;
  return <BarShape icon={<Icon className="h-[1.35rem] w-[1.35rem]" />} label={item.label} on={on} onClick={() => setSection(item.id)} />;
}

function MenuGrid({ groups, current, onPick }: { groups: Group[]; current: string; onPick: () => void }) {
  const { setSection } = useCampus();
  return (
    <div className="grid gap-5">
      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="mb-2 text-lg">{group.title}</h3>
          <div className="grid grid-cols-4 gap-x-1 gap-y-3 rounded-card bg-surface px-2 py-4 shadow-lift sm:grid-cols-5">
            {group.items.map((item) => {
              const on = item.id === current;
              return (
                <button key={item.id} type="button" aria-current={on ? "page" : undefined} onClick={() => { setSection(item.id); onPick(); }} className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl text-center transition active:scale-[0.94]">
                  <IconTile icon={item.icon} hue={hueOf(item.id)} className={`h-13 w-13 rounded-[1.05rem] ${on ? "ring-3 ring-yellow ring-offset-2 ring-offset-surface" : ""}`} />
                  <span className={`text-[0.82rem] leading-[1.2] break-words ${on ? "font-bold" : "font-medium"}`}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function SideNav({ groups, current }: { groups: Group[]; current: string }) {
  const { setSection } = useCampus();
  return (
    <nav aria-label={tr("Sections")} className="grid gap-5">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1 px-3 text-sm text-muted">{group.title}</p>
          {group.items.map((item) => {
            const on = item.id === current;
            return (
              <button key={item.id} type="button" aria-current={on ? "page" : undefined} onClick={() => setSection(item.id)} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left font-medium ${on ? "bg-mint text-green" : "hover:bg-surface"}`}>
                <IconTile icon={item.icon} hue={hueOf(item.id)} className="h-7.5 w-7.5 rounded-[0.6rem]" />
                {item.label}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** The notices already written for this login. They were saved before, but no screen showed them. */
function Inbox() {
  const { ws, save } = useCampus();
  const [open, setOpen] = useState(false);
  const unread = ws.notifications.filter((note) => !note.readAt);
  return (
    <>
      <button type="button" aria-label={unread.length ? tr("Notifications, {0} unread", unread.length) : tr("Notifications")} onClick={() => setOpen(true)} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full active:bg-white/15">
        <Bell className="h-[1.35rem] w-[1.35rem]" />
        {unread.length ? <span className="absolute top-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-yellow px-1 text-xs font-bold text-[#17224d]">{unread.length > 9 ? "9+" : unread.length}</span> : null}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={tr("Notifications")}>
        {ws.notifications.map((note) => (
          <button key={note.id} type="button" disabled={Boolean(note.readAt)} onClick={() => void save({ type: "notification.read", notificationId: note.id })} className="mb-2 flex w-full gap-3 rounded-card bg-surface p-3 text-left shadow-lift">
            <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${note.readAt ? "bg-line" : "bg-blue"}`} />
            <span className="min-w-0">
              <span className={`block ${note.readAt ? "text-muted" : "font-semibold"}`}>{trNote(note.title)}</span>
              <span className="block text-sm">{trNote(note.body)}</span>
              <span className="block text-sm text-muted">{note.createdAt.slice(0, 16).replace("T", " ")}{note.readAt ? "" : tr(". Tap to mark read.")}</span>
            </span>
          </button>
        ))}
        {!ws.notifications.length ? <Empty>{tr("Homework, attendance, fee and school notices for this login will show here.")}</Empty> : null}
      </Sheet>
    </>
  );
}

/** Desk, language, theme, phone alerts, and sign out. They used to crowd the top bar. */
function Account() {
  const { ws, school, save, setLang } = useCampus();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const lang = ws.profile.language;
  const dark = ws.profile.theme === "dark";
  const name = ws.profile.displayName || ws.profile.email || "Account";
  return (
    <>
      <button type="button" aria-label={tr("Account and settings")} onClick={() => setOpen(true)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white font-bold text-[#145a41]">
        {name.charAt(0).toUpperCase()}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={name}>
        <p className="mb-4 text-sm text-muted">{ws.profile.email}{school?.orgCode ? tr(". Organization ID {0}", formatOrgCode(school.orgCode)) : ""}</p>
        {ws.roles.length > 1 ? (
          <section className="mb-4">
            <h3 className="mb-2 text-[0.95rem] text-muted">{lang === "hi" ? "कौन सा डेस्क" : "Open as"}</h3>
            <div className="overflow-hidden rounded-card bg-surface shadow-lift">
              {ws.roles.map((role: Role) => (
                <button key={role} type="button" aria-pressed={role === ws.profile.activeRole} onClick={() => { setOpen(false); void save({ type: "profile", activeRole: role }); }} className="flex min-h-12 w-full items-center justify-between border-b border-line px-4 text-left last:border-0">
                  <span className={role === ws.profile.activeRole ? "font-semibold text-green" : ""}>{roleName(role, lang)}</span>
                  {role === ws.profile.activeRole ? <span className="text-sm font-semibold text-green">{tr("Open now")}</span> : <ChevronRight aria-hidden className="h-5 w-5 text-muted" />}
                </button>
              ))}
            </div>
          </section>
        ) : null}
        <div className="mb-3 flex items-center justify-between gap-3 rounded-card bg-surface py-1.5 pr-1.5 pl-4 shadow-lift"><span className="font-semibold">Language / भाषा</span><LangSwitch lang={lang} choose={setLang} className="bg-sunk" /></div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void save({ type: "profile", theme: dark ? "light" : "dark" })} className="flex min-h-12 items-center justify-center gap-2 rounded-card bg-surface px-3 font-semibold shadow-lift">
            {dark ? <Sun aria-hidden className="h-5 w-5" /> : <Moon aria-hidden className="h-5 w-5" />}
            {dark ? t(lang, "light") : t(lang, "dark")}
          </button>
          <PushToggle />
          {authEnabled && !hasGateSessionMarker() ? (
            <button type="button" disabled={leaving} onClick={() => { setLeaving(true); void signOut().catch(() => setLeaving(false)); }} className="flex min-h-12 items-center justify-center gap-2 rounded-card bg-surface px-3 font-semibold text-berry shadow-lift">
              <LogOut aria-hidden className="h-5 w-5" />
              {leaving ? tr("Signing out…") : tr("Sign out")}
            </button>
          ) : null}
        </div>
        {authEnabled && !hasGateSessionMarker() && !school?.demo ? <Fold title={lang === "hi" ? "पासवर्ड बदलें" : "Change password"}><PasswordForm /></Fold> : null}
      </Sheet>
    </>
  );
}

function Desk({ section }: { section: string }) {
  const { ws, save } = useCampus();
  const [code, setCode] = useState("");
  const role = ws.profile.activeRole;
  if (!ws.schools.length && role !== "platform") {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="text-[1.75rem]">{tr("This account is not on a live school")}</h1>
        <p className="mt-2 text-muted">{tr("Schools are opened by the platform admin. If you already have an invite, paste it. Otherwise sign in again with the Organization ID.")}</p>
        <form className="mt-5 rounded-card bg-surface p-4 shadow-lift" onSubmit={(event) => { event.preventDefault(); void save({ type: "invite.accept", code: code.trim() }); }}>
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder={tr("Invite code")} className="min-h-11 w-full rounded-xl border border-line px-3" />
          <button type="submit" className="mt-3 min-h-11 rounded-xl bg-green px-4 font-semibold text-green-ink">{tr("Use invite")}</button>
        </form>
        <a href="/login" className="mt-4 inline-flex min-h-11 items-center text-green">{tr("Enter an Organization ID")}</a>
      </div>
    );
  }
  return (
    <div>
      {ws.profile.mustChangePassword ? (
        <section className="mb-4 rounded-card bg-yellow-tint p-4">
          <h2 className="mb-2 text-lg">{ws.profile.language === "hi" ? "अपना पासवर्ड बनाएँ" : "Set your own password"}</h2>
          <PasswordForm temporary />
        </section>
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
