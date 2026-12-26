import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { EmailAuth } from "./email-auth";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { askTeacher, getWorkspace, perform } from "@/lib/edubharat/api";
import { swapQuotes } from "@/lib/edubharat/pack";
import { flushPaperQueue } from "@/lib/edubharat/paper-queue";
import type { Action, Learner, PerformResult, School, Workspace } from "@/lib/edubharat/types";
import { Mark } from "./bits";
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
const CACHE = "eb-ws-v1";
const QUEUE = "eb-queue-v1";

function readCache(): Workspace | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CACHE);
    return raw ? (JSON.parse(raw) as Workspace) : null;
  } catch {
    return null;
  }
}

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
  const { user, isPending } = useCurrentUserState();
  const say = useSay();
  if (isPending) return <Splash line={tr("Opening your school…")} />;
  if (!user) {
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
  return <CampusProvider>{children}</CampusProvider>;
}

function CampusProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate({ from: "/app" });
  const search = useSearch({ from: "/app" });
  const [queued, setQueued] = useState(0);
  const [busy, setBusy] = useState(false);
  const [fallback, setFallback] = useState<Workspace | null>(null);
  const [cached] = useState<Workspace | null>(() => readCache());
  const query = useQuery({
    queryKey: ["ws"],
    queryFn: async () => JSON.parse(swapQuotes(await getWorkspace())) as Workspace,
    initialData: cached ?? undefined,
    initialDataUpdatedAt: cached ? 0 : undefined,
    staleTime: 20_000,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    setQueued(readQueue().length);
  }, []);

  useEffect(() => {
    if (!query.data) return;
    try {
      const raw = JSON.stringify(query.data);
      if (raw.length < 1_500_000) localStorage.setItem(CACHE, raw);
    } catch {
      // A full campus can exceed the phone's storage. The live copy still shows.
    }
    document.documentElement.classList.toggle("dark", query.data.profile.theme === "dark");
  }, [query.data]);

  useEffect(() => {
    if (query.isError) setFallback(readCache());
  }, [query.isError]);

  // The page changes language on the tap. The saved profile follows, so a slow network does not hold it back.
  const [lang, showLang] = useState<"en" | "hi" | null>(null);
  const found = query.data ?? fallback;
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
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const next = [...readQueue(), action];
      localStorage.setItem(QUEUE, JSON.stringify(next));
      setQueued(next.length);
      toast("Saved on this device. It will send when you are back online.");
      return null;
    }
    setBusy(true);
    try {
      const result = await perform({ data: action });
      if (action.type === "attendance") {
        // One tap changes one mark. The whole school is not loaded again for it.
        queryClient.setQueryData<Workspace>(["ws"], (old) => old && { ...old, attendance: [...old.attendance.filter((row) => row.learnerId !== action.learnerId || row.day !== action.day), { id: `${action.learnerId}:${action.day}`, schoolId: action.schoolId, learnerId: action.learnerId, day: action.day, status: action.status }] });
      } else if (action.type !== "bus.ping") await queryClient.invalidateQueries({ queryKey: ["ws"] });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save";
      if (/failed to fetch|network/i.test(message)) {
        const next = [...readQueue(), action];
        localStorage.setItem(QUEUE, JSON.stringify(next));
        setQueued(next.length);
        toast("Could not reach Edu Bharat. The change is waiting to retry.");
        return null;
      }
      toast.error(message);
      return null;
    } finally {
      setBusy(false);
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
    try {
      const params = new URLSearchParams();
      params.set("section", section);
      if (extra?.node) params.set("node", extra.node);
      if (extra?.module) params.set("module", extra.module);
      localStorage.setItem("eb-hold", JSON.stringify({ path: `/app?${params}`, at: Date.now() }));
    } catch {
      // Storage can be blocked. The URL still updates.
    }
    // A new section is a new step, so the phone's back button returns to the last one instead of leaving the app.
    void navigate({ search: next, replace: section === search.section && !extra });
  }

  const school = ws?.schools.find((item) => item.id === ws.profile.activeSchoolId) ?? ws?.schools[0] ?? null;
  const learner = ws?.learners.find((item) => item.id === ws.profile.activeLearnerId) ?? ws?.learners[0] ?? null;
  const sync: "synced" | "saved" | "queued" = queued > 0 ? "queued" : query.isError && fallback ? "saved" : "synced";

  const value = useMemo(
    () => (ws ? { ws, school, learner, busy, sync, queued, save, ask, setLang, setSection } : null),
    [ws, school, learner, busy, sync, queued, search.section],
  );

  if (!ws) {
    return <Splash line={query.isError ? tr("The school could not be opened. Check the network, then open the app again.") : tr("Preparing your school…")} />;
  }

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
}

function Splash({ line }: { line: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-cover px-6 text-white">
      <div className="text-center">
        <Mark className="mx-auto h-20 w-20 rounded-[1.4rem] ring-1 ring-white/30" />
        <h1 className="mt-5 text-3xl">{tr("Edu Bharat")}</h1>
        <p role="status" className="mt-1 text-white/85">{line}</p>
      </div>
    </main>
  );
}
