import { useEffect, useState } from "react";
import { demoSchool, demoStep, removeDemo } from "@/lib/edubharat/demo-api";
import { DEMO_STEPS } from "@/lib/edubharat/demo";
import { Btn, Fold } from "./bits";
import { useSay } from "./public";
import { toast, trLine } from "./words";

const LINES: Record<(typeof DEMO_STEPS)[number], [string, string]> = {
  people: ["School, 1,000 children and staff", "स्कूल, 1,000 बच्चे और स्टाफ़"], attendance: ["Five months of attendance", "पाँच महीने की हाज़िरी"], fees: ["Fees, receipts, salary and spending", "फीस, रसीद, वेतन और ख़र्च"],
  marks: ["Exams, marks and timetable", "परीक्षा, अंक और समय-सारणी"], classes: ["Homework, live classes and messages", "गृहकार्य, लाइव कक्षा और संदेश"], papers: ["Papers and photos of the children", "बच्चों के काग़ज़ात और फ़ोटो"],
  office: ["Admissions, TC, bus, library, stock", "प्रवेश, टीसी, बस, पुस्तकालय, सामान"], reports: ["Reports for the principal", "प्रधानाचार्य की रिपोर्ट"],
};

/** The platform owner makes the demo school here, makes it fresh again, or takes it away. */
export function DemoPanel({ onDone }: { onDone?: () => void }) {
  const { t } = useSay();
  const [info, setInfo] = useState<Awaited<ReturnType<typeof demoSchool>> | undefined>(undefined);
  const [at, setAt] = useState(-1);
  const [stuck, setStuck] = useState("");
  const busy = at >= 0;
  useEffect(() => { void demoSchool().then(setInfo).catch(() => setInfo(null)); }, []);

  async function make(from = 0) {
    if (from === 0 && info?.ready && !window.confirm(t("Make the demo school fresh? Everything changed inside the demo is lost. Your real schools are not touched.", "डेमो स्कूल फिर से नया बनाएँ? डेमो के अंदर किए बदलाव हट जाएँगे। आपके असली स्कूलों को कुछ नहीं होगा।"))) return;
    setStuck("");
    for (let step = from; step < DEMO_STEPS.length; step += 1) {
      setAt(step);
      try { setInfo(await demoStep({ data: { step: DEMO_STEPS[step]! } })); } catch (error) {
        setStuck(trLine(error instanceof Error ? error.message : "That did not work. Check the network and try again."));
        setAt(-1);
        return;
      }
    }
    setAt(-1);
    toast.success(t("The demo school is ready.", "डेमो स्कूल तैयार है।"));
    onDone?.();
  }

  return (
    <section className="mt-6 rounded-card bg-surface p-4 shadow-lift">
      <h2 className="text-2xl">{t("Demo school", "डेमो स्कूल")}</h2>
      <p className="mt-1 text-muted">{t("A made-up school with 1,000 children where every part of the app is filled. Show it to a principal, or try things here before your real school.", "1,000 बच्चों का बनाया हुआ स्कूल, जिसमें ऐप का हर हिस्सा भरा है। प्रधानाचार्य को दिखाएँ, या असली स्कूल से पहले यहाँ आज़माएँ।")}</p>
      {info?.ready && !busy ? (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-mint p-4">
          <dt className="text-muted">{t("Login ID", "लॉगिन आईडी")}</dt><dd className="font-semibold break-all">{info.email}</dd>
          <dt className="text-muted">{t("Organization ID", "ऑर्गनाइज़ेशन आईडी")}</dt><dd className="font-semibold">{info.orgCode}</dd>
          <dt className="text-muted">{t("Children", "बच्चे")}</dt><dd className="font-semibold">{info.kids.toLocaleString("en-IN")}</dd>
          <dt className="text-muted">{t("Made on", "कब बना")}</dt><dd className="font-semibold">{info.at.replace("T", " ")}</dd>
        </dl>
      ) : null}
      {busy ? (
        <div className="mt-3" role="status">
          <div className="h-2.5 overflow-hidden rounded-full bg-sunk"><div className="h-full rounded-full bg-green transition-[width] duration-500" style={{ width: `${((at + 0.5) / DEMO_STEPS.length) * 100}%` }} /></div>
          <p className="mt-2 font-semibold">{t(...LINES[DEMO_STEPS[at]!])}</p>
          <p className="text-sm text-muted">{t(`Step ${at + 1} of ${DEMO_STEPS.length}. Keep this page open.`, `${DEMO_STEPS.length} में से ${at + 1} क़दम। यह पेज खुला रखें।`)}</p>
        </div>
      ) : null}
      {stuck ? <p role="alert" className="mt-3 rounded-xl bg-yellow-tint p-3">{stuck}</p> : null}
      <Btn className="mt-3 w-full" disabled={busy || info === undefined} onClick={() => void make()}>{info?.ready ? t("Make it fresh again", "फिर से नया बनाएँ") : stuck ? t("Try again from the start", "शुरू से फिर बनाएँ") : t("Make the demo school", "डेमो स्कूल बनाएँ")}</Btn>
      {info && !busy ? (
        <Fold title={t("Take the demo school away", "डेमो स्कूल हटाएँ")}>
          <p className="mb-2">{t("The demo school and its login are removed. No real school is touched.", "डेमो स्कूल और उसका लॉगिन हट जाएगा। किसी असली स्कूल को कुछ नहीं होगा।")}</p>
          <Btn kind="line" className="text-berry" onClick={() => { if (window.confirm(t("Remove the demo school?", "डेमो स्कूल हटा दें?"))) void removeDemo().then(() => { setInfo(null); onDone?.(); toast.success(t("Removed.", "हट गया।")); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not remove")); }}>{t("Remove", "हटाएँ")}</Btn>
        </Fold>
      ) : null}
    </section>
  );
}
