import { useState } from "react";
import { Field } from "./bits";
import { useCampus } from "./provider";
import { useT } from "./use-load";

/** Search by name, class or roll number, then tap the child. Two children with one name are told apart by class. */
export function FindChild({ value, onChange, classLabel }: { value: string; onChange: (id: string) => void; classLabel?: string }) {
  const { ws, school } = useCampus();
  const { t } = useT();
  const [query, setQuery] = useState("");
  const mine = ws.learners.filter((row) => row.schoolId === school?.id && (!classLabel || row.classLabel === classLabel));
  const chosen = mine.find((row) => row.id === value);
  if (chosen) {
    return (
      <div className="flex min-h-12 items-center gap-3 rounded-xl bg-mint px-3">
        <span className="min-w-0 flex-1 leading-tight font-semibold">{chosen.name} <span className="font-normal">{chosen.classLabel}-{chosen.section}, {t("roll", "रोल")} {chosen.rollNo || "–"}</span></span>
        <button type="button" className="min-h-11 px-2 font-semibold text-blue" onClick={() => onChange("")}>{t("Change", "बदलें")}</button>
      </div>
    );
  }
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = words.length ? mine.filter((row) => words.every((word) => `${row.name} ${row.classLabel}-${row.section} ${row.rollNo}`.toLowerCase().includes(word))) : [];
  return (
    <div>
      <Field label={t("Student", "विद्यार्थी")} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Name, class or roll", "नाम, कक्षा या रोल")} />
      {found.length ? (
        <div className="mt-2 overflow-hidden rounded-xl border border-line">
          {found.slice(0, 6).map((row) => (
            <button key={row.id} type="button" className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-line px-3 text-left last:border-0 active:bg-sunk" onClick={() => { onChange(row.id); setQuery(""); }}>
              <span className="font-medium">{row.name}</span><span className="shrink-0 text-sm text-muted">{row.classLabel}-{row.section}, {row.rollNo || "–"}</span>
            </button>
          ))}
        </div>
      ) : words.length ? <p className="mt-2 text-sm text-muted">{t("No student matches.", "कोई विद्यार्थी नहीं मिला।")}</p> : null}
      {found.length > 6 ? <p className="mt-1 text-sm text-muted">{t(`${found.length} found. Type more to narrow it.`, `${found.length} मिले। और लिखें।`)}</p> : null}
    </div>
  );
}
