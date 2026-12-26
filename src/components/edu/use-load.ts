import { useCallback, useEffect, useRef, useState } from "react";
import { useCampus } from "./provider";
import { toast, trLine } from "./words";

export function fail(error: unknown) {
  toast.error(error instanceof Error && error.message ? error.message : "That did not work. Check the network and try again.");
}

/** Loads once for a key and again on reload(). An answer that comes back late for an older key is dropped. */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const latest = useRef(load);
  latest.current = load;
  const turn = useRef(0);
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const next = await latest.current();
      if (mine === turn.current) { setData(next); setError(""); }
    } catch (reason) {
      if (mine === turn.current) setError(trLine(reason instanceof Error ? reason.message : "This could not be opened."));
    }
  }, []);
  useEffect(() => { setData(null); void reload(); return () => { turn.current += 1; }; }, [key, reload]);
  return { data, error, reload };
}

/** Runs one action at a time and says what went wrong. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (job: () => Promise<unknown>) => {
    setBusy(true);
    try { await job(); return true; } catch (error) { fail(error); return false; } finally { setBusy(false); }
  }, []);
  return { busy, run };
}

export function useT() {
  const { ws } = useCampus();
  const hi = ws.profile.language === "hi";
  return { hi, t: (en: string, hindi: string) => (hi ? hindi : en) };
}

export function saveFile(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Turns a phone photo into a small JPEG. Smaller sizes are tried until it fits. */
export async function shrink(file: File, side: number, maxChars: number, shape?: number): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("This photo could not be read. Use a JPG or PNG."); });
  let { width, height } = bitmap;
  let x = 0;
  let y = 0;
  if (shape) {
    if (width / height > shape) { const w = height * shape; x = (width - w) / 2; width = w; } else { const h = width / shape; y = (height - h) / 3; height = h; }
  }
  for (const [scale, quality] of [[1, 0.8], [1, 0.62], [0.8, 0.6], [0.6, 0.55], [0.45, 0.5]] as const) {
    const ratio = Math.min(1, (side * scale) / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    canvas.getContext("2d")!.drawImage(bitmap, x, y, width, height, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL("image/jpeg", quality);
    if (out.length <= maxChars) return out;
  }
  throw new Error("This photo is too big. Try another one.");
}
