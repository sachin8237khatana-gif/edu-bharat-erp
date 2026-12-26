import { useCallback, useState } from "react";
import { reasonOf } from "@/lib/edubharat/offline";
import { toast } from "./words";

/** useBusy() for pages before sign-in, where there is no open school to read the language from. */
export function useBusyPlain() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (job: () => Promise<unknown>) => {
    setBusy(true);
    try { await job(); } catch (error) { toast.error(reasonOf(error)); } finally { setBusy(false); }
  }, []);
  return { busy, run };
}
