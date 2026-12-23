import { uploadDocument } from "./office-api";

type PaperJob = {
  schoolId: string;
  learnerId: string;
  category: string;
  fileName: string;
  mime: string;
  dataUrl: string;
};

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const req = indexedDB.open("eb-papers", 1);
    req.onerror = () => resolve(null);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains("queue")) req.result.createObjectStore("queue", { autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
  });
}

export async function enqueuePaper(job: PaperJob): Promise<void> {
  const db = await openDb();
  if (!db) throw new Error("This browser cannot keep the file for later");
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("queue", "readwrite");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(new Error("Could not keep the file on this device"));
    tx.objectStore("queue").add(job);
  });
}

export async function flushPaperQueue(): Promise<number> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return 0;
  const db = await openDb();
  if (!db || !db.objectStoreNames.contains("queue")) return 0;
  const jobs = await new Promise<{ key: IDBValidKey; value: PaperJob }[]>((resolve) => {
    const items: { key: IDBValidKey; value: PaperJob }[] = [];
    const tx = db.transaction("queue", "readonly");
    const cursor = tx.objectStore("queue").openCursor();
    cursor.onerror = () => resolve([]);
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) {
        resolve(items);
        return;
      }
      items.push({ key: row.key, value: row.value as PaperJob });
      row.continue();
    };
  });
  let sent = 0;
  for (const job of jobs) {
    try {
      await uploadDocument({ data: job.value });
      await new Promise<void>((resolve) => {
        const tx = db.transaction("queue", "readwrite");
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.objectStore("queue").delete(job.key);
      });
      sent += 1;
    } catch {
      break;
    }
  }
  return sent;
}
