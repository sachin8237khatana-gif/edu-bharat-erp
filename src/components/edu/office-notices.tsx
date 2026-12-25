import { useEffect, useState } from "react";
import { toast } from "sonner";
import { officeNotices, readOfficeNotice } from "@/lib/edubharat/voice-api";
import { Btn, Card, shortDay } from "./bits";

/** The end-of-day call and SMS bill. Render it on the school desk only. The server refuses every other workspace. */
export function OfficeNotices({ schoolId, unreadOnly = false }: { schoolId: string; unreadOnly?: boolean }) {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof officeNotices>>>([]);
  useEffect(() => {
    let live = true;
    setRows([]);
    void officeNotices({ data: { schoolId } }).then((next) => { if (live) setRows(next); }).catch(() => undefined);
    return () => { live = false; };
  }, [schoolId]);
  const shown = unreadOnly ? rows.filter((row) => !row.read) : rows;
  if (!shown.length) return null;
  return (
    <Card className="mb-3">
      <h2 className="text-lg">Daily call and SMS bill</h2>
      {shown.map((row) => (
        <div key={row.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
          <p className={`text-sm ${row.read ? "text-muted" : "font-medium"}`}><span className="block text-muted">{shortDay(row.day)}</span>{row.body}</p>
          {row.read ? null : (
            <Btn kind="line" onClick={() => void readOfficeNotice({ data: { schoolId, noticeId: row.id } })
              .then(() => setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, read: true } : item))))
              .catch((error) => toast.error(error instanceof Error ? error.message : "Could not save"))}>Mark read</Btn>
          )}
        </div>
      ))}
      <p className="mt-2 text-sm text-muted">Only calls and SMS that Fast2SMS accepted are counted. This screen does not take payment.</p>
    </Card>
  );
}
