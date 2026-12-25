import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Mark } from "@/components/edu/bits";
import { listLiveSchools, submitAdmission, trackAdmission } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/admit")({
  component: Admit,
});

type School = Awaited<ReturnType<typeof listLiveSchools>>[number];

const CLASSES = ["Nursery", "LKG", "UKG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

function Admit() {
  const [schools, setSchools] = useState<School[]>([]);
  const [district, setDistrict] = useState("all");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [slip, setSlip] = useState<{ number: string; school: string; code: string; status: string }[]>([]);
  const [trackNo, setTrackNo] = useState("");
  const [trackPhone, setTrackPhone] = useState("");
  const [tracked, setTracked] = useState("");

  useEffect(() => {
    void listLiveSchools().then(setSchools).catch(() => setSchools([]));
  }, []);

  const districts = useMemo(
    () => ["all", ...new Set(schools.map((school) => school.district || school.city).filter(Boolean))],
    [schools],
  );
  const visible = schools.filter((school) => {
    const place = school.district || school.city;
    const areaOk = district === "all" || place === district;
    const text = `${school.displayName} ${school.city} ${school.code}`.toLowerCase();
    return areaOk && text.includes(query.trim().toLowerCase());
  });

  function toggle(orgCode: string) {
    setPicked((current) => {
      if (current.includes(orgCode)) return current.filter((item) => item !== orgCode);
      if (current.length >= 5) {
        toast.error("Ek bacche ke liye ek baar mein 5 school tak.");
        return current;
      }
      return [...current, orgCode];
    });
  }

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const result = await submitAdmission({
        data: {
          orgCodes: picked,
          studentName: String(form.get("studentName") ?? ""),
          dob: String(form.get("dob") ?? ""),
          gender: String(form.get("gender") ?? ""),
          fatherName: String(form.get("fatherName") ?? ""),
          motherName: String(form.get("motherName") ?? ""),
          phone: String(form.get("phone") ?? ""),
          address: String(form.get("address") ?? ""),
          previousSchool: String(form.get("previousSchool") ?? ""),
          previousClass: String(form.get("previousClass") ?? ""),
          applyingClass: String(form.get("applyingClass") ?? ""),
          documentNote: String(form.get("documentNote") ?? ""),
        },
      });
      setSlip(result.applications);
      setPicked([]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Application could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-bg px-4 py-6 text-ink">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="inline-flex items-center gap-2">
          <Mark />
          <span className="font-display text-2xl">Edu Bharat</span>
        </Link>
        <p className="mt-6 font-mono text-[11px] tracking-[0.18em] text-marigold uppercase">Online admission</p>
        <h1 className="mt-2 font-display text-4xl">Ek app se school chuno aur form bhejo.</h1>
        <p className="mt-3 text-sm text-muted">Alag-alag school ke liye alag app nahi. Ek bacche ka form 5 school tak ja sakta hai. Har school apna faisla khud karega.</p>

        <label className="mt-6 block text-sm">
          Zila
          <select className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3" value={district} onChange={(event) => setDistrict(event.target.value)}>
            {districts.map((item) => <option key={item} value={item}>{item === "all" ? "Saare zile" : item}</option>)}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          School ka naam
          <input className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Prince, Dausa..." />
        </label>
        <div className="mt-3 space-y-2">
          {visible.map((school) => (
            <button key={school.orgCode} type="button" onClick={() => toggle(school.orgCode)} className={`flex w-full min-h-11 items-center gap-3 rounded-2xl border px-3 py-2 text-left ${picked.includes(school.orgCode) ? "border-green bg-green/10" : "border-line bg-surface"}`}>
              <span className="font-display text-xl">{school.displayName}</span>
              <span className="text-sm text-muted">{school.city}</span>
              <span className="ml-auto font-mono text-[11px]">{school.code}</span>
            </button>
          ))}
          {!visible.length ? <p className="text-sm text-muted">Is zile mein abhi koi live school nahi hai.</p> : null}
        </div>

        <form className="mt-6 grid gap-3" onSubmit={(event) => void send(event)}>
          <p className="text-sm">{picked.length} school selected</p>
          <input name="studentName" required placeholder="Bacche ka naam" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="dob" required type="date" aria-label="Date of birth" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="gender" placeholder="Gender" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="fatherName" placeholder="Father's name" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="motherName" placeholder="Mother's name" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="phone" required inputMode="numeric" placeholder="Parent mobile, 10 digits" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="address" placeholder="Address" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="previousSchool" placeholder="Previous school" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input name="previousClass" placeholder="Previous class" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <select name="applyingClass" className="min-h-11 rounded-2xl border border-line bg-surface px-3" defaultValue="1">
            {CLASSES.map((label) => <option key={label}>{label}</option>)}
          </select>
          <textarea name="documentNote" placeholder="Kaun se documents aapke paas hain: photo, birth certificate, marksheet" className="min-h-24 rounded-2xl border border-line bg-surface px-3 py-2" />
          <button type="submit" disabled={busy} className="min-h-11 rounded-full bg-green px-4 text-green-ink">{busy ? "Sending…" : "Application bhejo"}</button>
        </form>

        {slip.length ? (
          <div className="mt-4 rounded-3xl border border-line bg-surface p-4">
            <h2 className="font-display text-2xl">Application number</h2>
            {slip.map((item) => (
              <p key={item.number} className="mt-2 text-sm">{item.school} · {item.code}<br />{item.number} · {item.status === "waiting" ? "Waiting list, seats full" : "School ke paas pahunch gaya"}</p>
            ))}
            <p className="mt-2 text-sm text-muted">Yahi number aur wahi mobile se status dekho. School approve karega to baccha us school ki list mein aa jayega.</p>
          </div>
        ) : null}

        <form className="mt-8 grid gap-3" onSubmit={(event) => {
          event.preventDefault();
          void trackAdmission({ data: { number: trackNo, phone: trackPhone } })
            .then((row) => setTracked(`${row.school}: ${row.studentName}, class ${row.applyingClass}, ${row.status}`))
            .catch((error) => toast.error(error instanceof Error ? error.message : "Not found"));
        }}>
          <h2 className="font-display text-2xl">Status dekho</h2>
          <input value={trackNo} onChange={(event) => setTrackNo(event.target.value)} placeholder="ADM000000" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <input value={trackPhone} onChange={(event) => setTrackPhone(event.target.value)} placeholder="Wahi mobile number" className="min-h-11 rounded-2xl border border-line bg-surface px-3" />
          <button type="submit" className="min-h-11 rounded-full border border-line px-4">Check</button>
          {tracked ? <p className="text-sm">{tracked}</p> : null}
        </form>
      </div>
    </main>
  );
}
