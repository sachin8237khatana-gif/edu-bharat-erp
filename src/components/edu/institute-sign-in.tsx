import { useEffect, useRef, useState, type FormEvent } from "react";
import { schoolDoor } from "@/lib/edubharat/entry-api";
import { Btn } from "./bits";
import type { Say } from "./public";
import type { Door } from "./school-front";
import { toast } from "./words";

const LAST = "eb-last-org";

/** The first step of every login: the school's Organization ID. The school's own page opens after it. */
export function InstituteSignIn({ orgDefault = "", t, onFound }: { orgDefault?: string; t: Say; onFound: (door: Door) => void }) {
  const [orgCode, setOrgCode] = useState(orgDefault);
  const [busy, setBusy] = useState(false);
  const found = useRef(onFound);
  found.current = onFound;

  async function open(code: string) {
    setBusy(true);
    try {
      const door = await schoolDoor({ data: { orgCode: code } });
      try { localStorage.setItem(LAST, door.orgCode); } catch { /* Only saves typing next time. */ }
      found.current(door);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No live school found for this Organization ID.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (orgDefault.replace(/\D/g, "").length >= 6) { setOrgCode(orgDefault); void open(orgDefault); }
    else try { setOrgCode(localStorage.getItem(LAST) ?? ""); } catch { /* A private window may refuse storage. */ }
  }, [orgDefault]);

  return (
    <form className="grid gap-3" onSubmit={(event: FormEvent) => { event.preventDefault(); void open(orgCode); }}>
      <label className="block">
        <span className="text-lg font-semibold">{t("Organization ID", "स्कूल की Organization ID")}</span>
        <input value={orgCode} autoComplete="off" placeholder="EB-482931" onChange={(event) => setOrgCode(event.target.value.toUpperCase())} className="mt-1.5 min-h-14 w-full rounded-xl border border-line px-4 text-2xl font-bold tracking-wide text-ink" />
      </label>
      <Btn type="submit" disabled={busy} className="min-h-13 text-lg">{busy ? t("Please wait…", "थोड़ा रुकें…") : t("Open the school", "स्कूल खोलें")}</Btn>
      <p className="text-muted">{t("Your school office gives you this ID. It is also printed on the login slip.", "यह आईडी स्कूल का दफ़्तर देता है। लॉगिन की पर्ची पर भी छपी है।")}</p>
    </form>
  );
}
