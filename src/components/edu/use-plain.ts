import { useCallback, useState } from "react";
import { toast } from "./words";

/** useBusy() for pages before sign-in, where there is no open school to read the language from. */
export function useBusyPlain() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (job: () => Promise<unknown>) => {
    setBusy(true);
    try { await job(); } catch (error) { toast.error(error instanceof Error && error.message ? error.message : "That did not work. Check the network and try again."); } finally { setBusy(false); }
  }, []);
  return { busy, run };
}
