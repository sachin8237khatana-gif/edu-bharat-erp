import { Bell, ChevronRight, LayoutGrid, LogOut, Moon, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { PushToggle } from "./push-toggle";
import { authClient, authEnabled, signOut } from "@/lib/auth/client";
import { hasGateSessionMarker } from "@/lib/auth/gate-session-marker";
import { markPasswordChanged } from "@/lib/edubharat/platform-api";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { t } from "@/lib/edubharat/i18n";
import { isSmall } from "@/lib/edubharat/power";
import type { Role } from "@/lib/edubharat/types";
import { Empty, Mark } from "./bits";
import { useCampus } from "./provider";
import { Sheet } from "./sheet";
import { groupsFor, roleName, type Group, type Item } from "./nav";
import { StudentDesk } from "./student";
import { DriverDesk, ParentDesk, PlatformDesk, SchoolDesk, TeacherDesk } from "./desks";

export function Shell({ section }: { section: string }) {
  const { ws, school, learner, sync, queued } = useCampus();
  const lang = ws.profile.language;
  const groups = groupsFor(ws.profile.activeRole, lang, { off: ws.offFeatures, small: isSmall(learner?.classLabel ?? "") });
  const items = groups.flatMap((group) => group.items);
  const current = items.some((item) => item.id === section) ? section : (items[0]?.id ?? "home");
  const bar = items.length > 5 ? items.slice(0, 4) : items;
  const [menu, setMenu] = useState(false);
  const name = school && ws.profile.activeRole !== "platform" ? school.appDisplayName || school.name : "Edu Bharat";

  useEffect(() => { window.scrollTo(0, 0); }, [current, ws.profile.activeRole]);

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="no-print sticky top-0 z-30 bg-cover pt-[env(safe-area-inset-top)] text-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <Mark className="h-8 w-8 shrink-0 rounded-lg ring-1 ring-white/30" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[1.05rem] leading-tight font-semibold">{name}</p>
            <p className="truncate text-sm leading-tight text-white/80">{roleName(ws.profile.activeRole, lang)}</p>
          </div>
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
          {school.trialEndsOn < ws.today
            ? `Trial ended on ${school.trialEndsOn}. New records are paused.`
            : `Trial open until ${school.trialEndsOn}.`}
        </p>
      ) : null}
      <div className="mx-auto flex max-w-7xl">
        <aside className="no-print sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-64 shrink-0 overflow-y-auto p-4 md:block">
          <SideNav groups={groups} current={current} />
        </aside>
        <main className="min-w-0 flex-1 px-4 pt-4 pb-28 md:pb-12">
          <Desk section={current} />
        </main>
      </div>
      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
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
      <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${on ? "bg-mint" : ""}`}>{icon}</span>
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
          <h3 className="mb-2 text-[0.95rem] text-muted">{group.title}</h3>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {group.items.map((item) => {
              const Icon = item.icon;
              const on = item.id === current;
              return (
                <button key={item.id} type="button" aria-current={on ? "page" : undefined} onClick={() => { setSection(item.id); onPick(); }} className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-card p-2 text-center text-sm leading-tight font-medium shadow-lift transition active:scale-[0.97] ${on ? "bg-mint text-green" : "bg-surface"}`}>
                  <Icon aria-hidden className={`h-6 w-6 ${on ? "" : "text-blue"}`} />
                  {item.label}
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
    <nav aria-label="Sections" className="grid gap-5">
      {groups.map((group) => (
        <div key={group.title}>
          <p className="mb-1 px-3 text-sm text-muted">{group.title}</p>
          {group.items.map((item) => {
            const Icon = item.icon;
            const on = item.id === current;
            return (
              <button key={item.id} type="button" aria-current={on ? "page" : undefined} onClick={() => setSection(item.id)} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left font-medium ${on ? "bg-mint text-green" : "hover:bg-surface"}`}>
                <Icon aria-hidden className="h-5 w-5 shrink-0" />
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
      <button type="button" aria-label={unread.length ? `Notifications, ${unread.length} unread` : "Notifications"} onClick={() => setOpen(true)} className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full active:bg-white/15">
        <Bell className="h-[1.35rem] w-[1.35rem]" />
        {unread.length ? <span className="absolute top-1 right-1 grid h-5 min-w-5 place-items-center rounded-full bg-yellow px-1 text-xs font-bold text-[#17224d]">{unread.length > 9 ? "9+" : unread.length}</span> : null}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title="Notifications">
        {ws.notifications.map((note) => (
          <button key={note.id} type="button" disabled={Boolean(note.readAt)} onClick={() => void save({ type: "notification.read", notificationId: note.id })} className="mb-2 flex w-full gap-3 rounded-card bg-surface p-3 text-left shadow-lift">
            <span aria-hidden className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${note.readAt ? "bg-line" : "bg-blue"}`} />
            <span className="min-w-0">
              <span className={`block ${note.readAt ? "text-muted" : "font-semibold"}`}>{note.title}</span>
              <span className="block text-sm">{note.body}</span>
              <span className="block text-sm text-muted">{note.createdAt.slice(0, 16).replace("T", " ")}{note.readAt ? "" : ". Tap to mark read."}</span>
            </span>
          </button>
        ))}
        {!ws.notifications.length ? <Empty>Homework, attendance, fee and school notices for this login will show here.</Empty> : null}
      </Sheet>
    </>
  );
}

/** Desk, language, theme, phone alerts, and sign out. They used to crowd the top bar. */
function Account() {
  const { ws, school, save } = useCampus();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const lang = ws.profile.language;
  const dark = ws.profile.theme === "dark";
  const name = ws.profile.displayName || ws.profile.email || "Account";
  return (
    <>
      <button type="button" aria-label="Account and settings" onClick={() => setOpen(true)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white font-bold text-[#145a41]">
        {name.charAt(0).toUpperCase()}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={name}>
        <p className="mb-4 text-sm text-muted">{ws.profile.email}{school?.orgCode ? `. Organization ID ${formatOrgCode(school.orgCode)}` : ""}</p>
        {ws.roles.length > 1 ? (
          <section className="mb-4">
            <h3 className="mb-2 text-[0.95rem] text-muted">{lang === "hi" ? "कौन सा डेस्क" : "Open as"}</h3>
            <div className="overflow-hidden rounded-card bg-surface shadow-lift">
              {ws.roles.map((role: Role) => (
                <button key={role} type="button" aria-pressed={role === ws.profile.activeRole} onClick={() => { setOpen(false); void save({ type: "profile", activeRole: role }); }} className="flex min-h-12 w-full items-center justify-between border-b border-line px-4 text-left last:border-0">
                  <span className={role === ws.profile.activeRole ? "font-semibold text-green" : ""}>{roleName(role, lang)}</span>
                  {role === ws.profile.activeRole ? <span className="text-sm font-semibold text-green">Open now</span> : <ChevronRight aria-hidden className="h-5 w-5 text-muted" />}
                </button>
              ))}
            </div>
          </section>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => void save({ type: "profile", language: lang === "en" ? "hi" : "en" })} className="min-h-12 rounded-card bg-surface px-3 font-semibold shadow-lift">
            {lang === "en" ? "हिंदी में देखें" : "Use English"}
          </button>
          <button type="button" onClick={() => void save({ type: "profile", theme: dark ? "light" : "dark" })} className="flex min-h-12 items-center justify-center gap-2 rounded-card bg-surface px-3 font-semibold shadow-lift">
            {dark ? <Sun aria-hidden className="h-5 w-5" /> : <Moon aria-hidden className="h-5 w-5" />}
            {dark ? t(lang, "light") : t(lang, "dark")}
          </button>
          <PushToggle />
          {authEnabled && !hasGateSessionMarker() ? (
            <button type="button" disabled={leaving} onClick={() => { setLeaving(true); void signOut().catch(() => setLeaving(false)); }} className="flex min-h-12 items-center justify-center gap-2 rounded-card bg-surface px-3 font-semibold text-berry shadow-lift">
              <LogOut aria-hidden className="h-5 w-5" />
              {leaving ? "Signing out…" : "Sign out"}
            </button>
          ) : null}
        </div>
      </Sheet>
    </>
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
        <h1 className="text-[1.75rem]">This account is not on a live school</h1>
        <p className="mt-2 text-muted">Schools are opened by the platform admin. If you already have an invite, paste it. Otherwise sign in again with the Organization ID.</p>
        <form className="mt-5 rounded-card bg-surface p-4 shadow-lift" onSubmit={(event) => { event.preventDefault(); void save({ type: "invite.accept", code: code.trim() }); }}>
          <input value={code} onChange={(event) => setCode(event.target.value)} placeholder="Invite code" className="min-h-11 w-full rounded-xl border border-line px-3" />
          <button type="submit" className="mt-3 min-h-11 rounded-xl bg-green px-4 font-semibold text-green-ink">Use invite</button>
        </form>
        <a href="/login" className="mt-4 inline-flex min-h-11 items-center text-green">Enter an Organization ID</a>
      </div>
    );
  }
  return (
    <div>
      {ws.profile.mustChangePassword ? (
        <form
          className="mb-4 rounded-card bg-yellow-tint p-4"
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
          <h2 className="text-lg">Set your own password</h2>
          <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="Temporary password" className="mt-3 min-h-11 w-full rounded-xl border border-line px-3" />
          <input type="password" value={nextPassword} onChange={(event) => setNextPassword(event.target.value)} placeholder="New password, at least 8 characters" className="mt-2 min-h-11 w-full rounded-xl border border-line px-3" />
          <button type="submit" className="mt-3 min-h-11 rounded-xl bg-green px-4 font-semibold text-green-ink">Save password</button>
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
