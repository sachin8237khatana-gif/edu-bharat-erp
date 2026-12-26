import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { EmailAuth } from "./email-auth";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { askTeacher, getWorkspace, perform } from "@/lib/edubharat/api";
import { swapQuotes } from "@/lib/edubharat/pack";
import { offline } from "@/lib/edubharat/offline";
import { MarkLine } from "@/lib/edubharat/mark-line";
import { flushPaperQueue } from "@/lib/edubharat/paper-queue";
import type { Action, Attendance, Learner, PerformResult, School, Workspace } from "@/lib/edubharat/types";
import { Btn, Mark } from "./bits";
import { writeHold } from "./hold-place";
import { dropSavedWorkspace, readSavedWorkspace, saveWorkspace } from "./saved-workspace";
import { toast, tr } from "./words";
import { keepLang, LangSwitch, useSay } from "./public";

type Campus = {
  ws: Workspace;
  school: School | null;
  learner: Learner | null;
  busy: boolean;
  sync: "synced" | "saved" | "queued";
  queued: number;
  save: (action: Action) => Promise<PerformResult | null>;
  ask: (message: string, imageDataUrl?: string) => Promise<string | null>;
  setLang: (next: "en" | "hi") => void;
  setSection: (section: string, extra?: { node?: string; module?: string }) => void;
};

const CampusContext = createContext<Campus | null>(null);
const QUEUE = "eb-queue-v1";

function readQueue(): Action[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE);
    return raw ? (JSON.parse(raw) as Action[]) : [];
  } catch {
    return [];
  }
}

export function useCampus() {
  const value = useContext(CampusContext);
  if (!value) throw new Error("Campus missing");
  return value;
}

export function CampusGate({ children }: { children: ReactNode }) {
  const { user, isPending, unsure } = useCurrentUserState();
  const say = useSay();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const out = !isPending && !user && !unsure;
  useEffect(() => { if (out) dropSavedWorkspace(); }, [out]);
  if (!ready) return <Splash line={tr("Opening your school…")} />;
  if (out) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-4 py-10 text-ink">
        <div className="w-full max-w-sm rounded-card bg-surface p-5 shadow-lift">
          <div className="flex items-center justify-between"><Mark className="h-11 w-11" /><LangSwitch lang={say.lang} choose={say.choose} className="bg-sunk" /></div>
          <h1 className="mt-4 text-[1.75rem]">{tr("Sign in to your school")}</h1>
          <EmailAuth next="/app" />
        </div>
      </main>
    );
  }
  // The school is asked for in the same moment as the session. The server answers it only for a real session.
  return <CampusProvider userId={user?.id ?? null}>{children}</CampusProvider>;
}

function CampusProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate({ from: "/app" });
  const search = useSearch({ from: "/app" });
  const [queued, setQueued] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saved] = useState(readSavedWorkspace);
  const [marks] = useState(() => new MarkLine<PerformResult>(
    (row) => perform({ data: { type: "attendance", schoolId: row.schoolId, learnerId: row.learnerId, day: row.day, status: row.status } }),
    (at, row) => queryClient.setQueryData<Workspace>(["ws"], (old) => old && { ...old, attendance: [...old.attendance.filter((item) => item.learnerId !== at.learnerId || item.day !== at.day), ...(row ? [row] : [])] }),
    offline,
  ));
  const query = useQuery({
    queryKey: ["ws"],
    queryFn: async () => {
      const asked = Date.now();
      const next = JSON.parse(swapQuotes(await getWorkspace())) as Workspace;
      return { ...next, attendance: marks.over(next.attendance, asked) };
    },
    initialData: saved?.ws,
    initialDataUpdatedAt: saved ? 0 : undefined,
    staleTime: 20_000,
    retry: 2,
    retryDelay: (tries) => 700 * (tries + 1),
    refetchOnWindowFocus: false,
  });
  // A copy on the phone belongs to one login. Another login never sees it.
  const live = query.dataUpdatedAt > 0;
  const data = live || !userId || saved?.user === userId ? query.data : undefined;

  useEffect(() => {
    setQueued(readQueue().length);
  }, []);

  useEffect(() => {
    if (!data) return;
    document.documentElement.classList.toggle("dark", data.profile.theme === "dark");
    if (!live || !userId) return;
    // Writing a big school to the phone takes a moment, so it waits until the screen is drawn and the taps have settled.
    const timer = setTimeout(() => saveWorkspace(userId, data), 1200);
    return () => clearTimeout(timer);
  }, [data, live, userId]);

  // The page changes language on the tap. The saved profile follows, so a slow network does not hold it back.
  const [lang, showLang] = useState<"en" | "hi" | null>(null);
  const found = data;
  const ws = useMemo(() => (found && lang && found.profile.language !== lang ? { ...found, profile: { ...found.profile, language: lang } } : found), [found, lang]);
  function setLang(next: "en" | "hi") {
    showLang(next);
    keepLang(next);
    void save({ type: "profile", language: next });
  }

  async function flush(current: Action[] = readQueue()) {
    if (!current.length || !navigator.onLine) return;
    const pending = [...current];
    localStorage.setItem(QUEUE, "[]");
    setQueued(0);
    for (const action of pending) {
      try {
        await perform({ data: action });
      } catch {
        const again = readQueue();
        again.push(action);
        localStorage.setItem(QUEUE, JSON.stringify(again));
        setQueued(again.length);
        return;
      }
    }
    marks.settled();
    await queryClient.invalidateQueries({ queryKey: ["ws"] });
  }

  useEffect(() => {
    const retryPapers = () => {
      void flushPaperQueue().then((sent) => {
        if (sent > 0) {
          toast(`Papers uploaded now: ${sent}`);
          void queryClient.invalidateQueries({ queryKey: ["ws"] });
        }
      });
    };
    const onOnline = () => {
      void flush();
      retryPapers();
    };
    window.addEventListener("online", onOnline);
    retryPapers();
    return () => window.removeEventListener("online", onOnline);
  }, []);

  async function save(action: Action): Promise<PerformResult | null> {
    const row: Attendance | null = action.type === "attendance" ? { id: `${action.learnerId}:${action.day}`, schoolId: action.schoolId, learnerId: action.learnerId, day: action.day, status: action.status } : null;
    const known = row && (queryClient.getQueryData<Workspace>(["ws"])?.attendance.find((item) => item.learnerId === row.learnerId && item.day === row.day) ?? null);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const next = [...readQueue(), action];
      localStorage.setItem(QUEUE, JSON.stringify(next));
      setQueued(next.length);
      if (row) marks.hold(row, known);
      toast("Saved on this device. It will send when you are back online.");
      return null;
    }
    if (!row) setBusy(true);
    try {
      // One tap changes one mark, at once. The whole school is not loaded again for it.
      if (row) return await marks.tap(row, known);
      const result = await perform({ data: action });
      // The button must not wait for the whole school to load again. The new rows arrive behind it.
      if (action.type !== "bus.ping") void queryClient.invalidateQueries({ queryKey: ["ws"] });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save";
      if (offline(error)) {
        const next = [...readQueue(), action];
        localStorage.setItem(QUEUE, JSON.stringify(next));
        setQueued(next.length);
        toast("Could not reach Edu Bharat. The change is waiting to retry.");
        return null;
      }
      toast.error(message);
      return null;
    } finally {
      if (!row) setBusy(false);
    }
  }

  async function ask(message: string, imageDataUrl?: string) {
    if (!ws) return null;
    setBusy(true);
    try {
      const result = await askTeacher({
        data: {
          learnerId: ws.profile.activeLearnerId ?? "",
          message,
          imageDataUrl,
          lang: ws.profile.language,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["ws"] });
      if (!result.ok) {
        toast.error(result.error);
        return null;
      }
      return result.text;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI teacher is unavailable");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function setSection(section: string, extra?: { node?: string; module?: string }) {
    const next = {
      section,
      node: extra?.node,
      module: extra?.module,
    };
    const params = new URLSearchParams({ section, ...(extra?.node ? { node: extra.node } : {}), ...(extra?.module ? { module: extra.module } : {}) });
    writeHold(`/app?${params}`);
    // A new section is a new step, so the phone's back button returns to the last one instead of leaving the app.
    void navigate({ search: next, replace: section === search.section && !extra });
  }

  const school = ws?.schools.find((item) => item.id === ws.profile.activeSchoolId) ?? ws?.schools[0] ?? null;
  const learner = ws?.learners.find((item) => item.id === ws.profile.activeLearnerId) ?? ws?.learners[0] ?? null;
  const sync: "synced" | "saved" | "queued" = queued > 0 ? "queued" : query.isError ? "saved" : "synced";

  const value = useMemo(
    () => (ws ? { ws, school, learner, busy, sync, queued, save, ask, setLang, setSection } : null),
    [ws, school, learner, busy, sync, queued, search.section],
  );

  if (!ws) {
    return query.isError
      ? <Splash line={tr("The school could not be opened. Check the network and try again.")}><Btn kind="ghost" className="mt-5 bg-white !text-[#17224d]" disabled={query.isFetching} onClick={() => void query.refetch()}>{query.isFetching ? tr("Please wait…") : tr("Try again")}</Btn></Splash>
      : <Splash line={tr("Preparing your school…")} />;
  }

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
}

function Splash({ line, children }: { line: string; children?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-cover px-6 text-white">
      <div className="text-center">
        <Mark className="mx-auto h-20 w-20 rounded-[1.4rem] ring-1 ring-white/30" />
        <h1 className="mt-5 text-3xl">{tr("Edu Bharat")}</h1>
        <p role="status" className="mt-1 text-white/85">{line}</p>
        {children}
      </div>
    </main>
  );
}
