import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { toast } from "@/components/edu/words";
import { Area, Btn, Field, Pick } from "@/components/edu/bits";
import { PublicPage, useSay } from "@/components/edu/public";
import { listLiveSchools, submitAdmission, trackAdmission } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/admit")({
  component: Admit,
});

type School = Awaited<ReturnType<typeof listLiveSchools>>[number];

const CLASSES = ["Nursery", "LKG", "UKG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

/** What the office's own status words mean to a parent. */
const STATUS: Record<string, [string, string]> = {
  new: ["The school has the form.", "फ़ॉर्म स्कूल के पास है।"], pending: ["The school is checking the form.", "स्कूल फ़ॉर्म जाँच रहा है।"], documents: ["The school needs papers. Call the office.", "स्कूल को काग़ज़ चाहिए। दफ़्तर से बात करें।"],
  waiting: ["On the waiting list. Seats are full.", "प्रतीक्षा सूची में है। सीटें भर गई हैं।"], approved: ["Admission is approved.", "प्रवेश मंज़ूर हो गया।"], rejected: ["The school did not approve this form.", "स्कूल ने फ़ॉर्म मंज़ूर नहीं किया।"],
};

function Admit() {
  const say = useSay();
  const { t, hi } = say;
  const [gender, setGender] = useState("");
  const [klass, setKlass] = useState("1");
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
        toast.error(t("One child can apply to 5 schools at a time.", "एक बच्चे के लिए एक बार में 5 स्कूल तक।"));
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
          gender,
          fatherName: String(form.get("fatherName") ?? ""),
          motherName: String(form.get("motherName") ?? ""),
          phone: String(form.get("phone") ?? ""),
          address: String(form.get("address") ?? ""),
          previousSchool: String(form.get("previousSchool") ?? ""),
          previousClass: String(form.get("previousClass") ?? ""),
          applyingClass: klass,
          documentNote: String(form.get("documentNote") ?? ""),
        },
      });
      setSlip(result.applications);
      window.scrollTo(0, 0);
      setPicked([]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Application could not be sent.");
    } finally {
      setBusy(false);
    }
  }

  const card = "mt-3 rounded-card bg-surface p-4 shadow-lift first:mt-0";
  const step = (n: number, title: string) => <h2 className="mb-3 flex items-center gap-2.5 text-xl"><span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-base font-bold text-white tabular-nums">{n}</span>{title}</h2>;
  return (
    <PublicPage wide say={say} scene="student" title={t("Take admission", "प्रवेश लें")} sub={t("One form, up to 5 schools.", "एक फ़ॉर्म, 5 स्कूल तक।")}>
      {slip.length ? (
        <section className="mb-3 rounded-card bg-surface p-5 shadow-lift">
          <h2 className="text-2xl text-green">{t("Form sent", "फ़ॉर्म पहुँच गया")}</h2>
          <p className="mt-1 text-muted">{t("Write down these numbers. You need them to see the status.", "ये नंबर लिख लें। स्थिति देखने के लिए चाहिए।")}</p>
          {slip.map((item) => (
            <p key={item.number} className="mt-3 border-t border-line pt-3"><span className="block text-2xl font-bold tracking-wide tabular-nums">{item.number}</span>{item.school}{item.status === "waiting" ? <span className="block text-marigold">{t("Seats are full. This form is on the waiting list.", "सीटें भर गई हैं। फ़ॉर्म प्रतीक्षा सूची में है।")}</span> : null}</p>
          ))}
        </section>
      ) : null}
      <form onSubmit={(event) => void send(event)}>
        <section className={card}>
          {step(1, t("Choose the school", "स्कूल चुनें"))}
          {schools.length > 5 ? (
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Pick label={t("District", "ज़िला")} value={district} onChange={setDistrict} items={districts.map((item) => [item, item === "all" ? t("All districts", "सारे ज़िले") : item] as const)} />
              <Field label={t("School name", "स्कूल का नाम")} value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
          ) : null}
          <div className="grid gap-2">
            {visible.map((school) => {
              const on = picked.includes(school.orgCode);
              return (
                <button key={school.orgCode} type="button" aria-pressed={on} onClick={() => toggle(school.orgCode)} className={`flex min-h-16 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left ${on ? "border-green bg-mint" : "border-line"}`}>
                  <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl text-lg font-bold text-white" style={{ background: school.color }}>{school.logoUrl ? <img src={school.logoUrl} alt="" className="h-full w-full object-cover" /> : school.displayName.slice(0, 1)}</span>
                  <span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-semibold">{school.displayName}</span><span className="block text-sm text-muted">{school.city}</span></span>
                  <span aria-hidden className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${on ? "border-green bg-green text-green-ink" : "border-line"}`}>{on ? <Check className="h-4.5 w-4.5" /> : null}</span>
                </button>
              );
            })}
          </div>
          {!visible.length ? <p className="text-muted">{t("No school here takes online forms yet.", "यहाँ अभी कोई स्कूल ऑनलाइन फ़ॉर्म नहीं ले रहा।")}</p> : null}
        </section>
        <section className={card}>
          {step(2, t("The child", "बच्चा"))}
          <div className="grid gap-3">
            <Field label={t("Child's name", "बच्चे का नाम")} name="studentName" required />
            <div className="grid grid-cols-2 gap-2">
              <Field label={t("Date of birth", "जन्म तिथि")} name="dob" type="date" required />
              <Pick label={t("Class wanted", "किस कक्षा में")} value={klass} onChange={setKlass} items={CLASSES.map((label) => [label, /^\d/.test(label) ? (hi ? `कक्षा ${label}` : `Class ${label}`) : label] as const)} />
            </div>
            <div role="radiogroup" aria-label={t("Girl or boy", "लड़की या लड़का")} className="grid grid-cols-3 gap-2">
              {([["Girl", t("Girl", "लड़की")], ["Boy", t("Boy", "लड़का")], ["Other", t("Other", "अन्य")]] as const).map(([id, name]) => <button key={id} type="button" role="radio" aria-checked={gender === id} onClick={() => setGender(id)} className={`min-h-12 rounded-xl border font-semibold ${gender === id ? "border-green bg-mint text-green" : "border-line"}`}>{name}</button>)}
            </div>
          </div>
        </section>
        <section className={card}>
          {step(3, t("Parents", "माता-पिता"))}
          <div className="grid gap-3">
            <Field label={t("Mobile, 10 digits", "मोबाइल, 10 अंक")} name="phone" required inputMode="tel" autoComplete="tel" />
            <Field label={t("Father's name", "पिता का नाम")} name="fatherName" />
            <Field label={t("Mother's name", "माता का नाम")} name="motherName" />
            <Field label={t("Address", "पता")} name="address" autoComplete="street-address" />
          </div>
        </section>
        <section className={card}>
          {step(4, t("Old school and papers", "पुराना स्कूल और काग़ज़"))}
          <p className="-mt-1 mb-3 text-muted">{t("Leave empty if this is the first school.", "पहली बार स्कूल जा रहा है तो खाली छोड़ें।")}</p>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Field label={t("Old school", "पुराना स्कूल")} name="previousSchool" />
              <Field label={t("Old class", "पुरानी कक्षा")} name="previousClass" />
            </div>
            <Area label={t("Papers you have: photo, birth certificate, marksheet", "कौन से काग़ज़ हैं: फ़ोटो, जन्म प्रमाणपत्र, अंकतालिका")} name="documentNote" />
          </div>
          <Btn type="submit" disabled={busy || !picked.length} className="mt-4 min-h-14 w-full text-lg">{busy ? t("Sending…", "भेज रहे हैं…") : !picked.length ? t("Choose a school first", "पहले स्कूल चुनें") : picked.length === 1 ? t("Send the form", "फ़ॉर्म भेजें") : hi ? `${picked.length} स्कूलों को भेजें` : `Send to ${picked.length} schools`}</Btn>
        </section>
      </form>

      <form className="mt-8 grid gap-3 rounded-card bg-surface p-4 shadow-lift" onSubmit={(event) => {
        event.preventDefault();
        void trackAdmission({ data: { number: trackNo, phone: trackPhone } })
          .then((row) => setTracked(`${row.school}: ${row.studentName}, ${hi ? "कक्षा" : "class"} ${row.applyingClass}. ${t(...(STATUS[row.status] ?? [row.status, row.status]))}`))
          .catch((error) => toast.error(error instanceof Error ? error.message : "Not found"));
      }}>
        <h2 className="text-xl">{t("Already sent? See the status", "फ़ॉर्म भेज चुके हैं? स्थिति देखें")}</h2>
        <Field label={t("Form number", "फ़ॉर्म नंबर")} value={trackNo} onChange={(event) => setTrackNo(event.target.value)} placeholder="ADM000000" />
        <Field label={t("The same mobile", "वही मोबाइल")} value={trackPhone} inputMode="tel" onChange={(event) => setTrackPhone(event.target.value)} />
        <Btn type="submit" kind="line">{t("See status", "स्थिति देखें")}</Btn>
        {tracked ? <p role="status" className="rounded-xl bg-mint p-3 font-semibold">{tracked}</p> : null}
      </form>
    </PublicPage>
  );
}
