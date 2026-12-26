import { useState } from "react";
import { studentSlips } from "@/lib/edubharat/entry-api";
import { classCodes } from "@/lib/edubharat/erp-api";
import { whatsAppLink } from "@/lib/edubharat/office";
import { formatOrgCode } from "@/lib/edubharat/org-code";
import { classSort } from "@/lib/edubharat/power";
import { Btn, Card, Pick } from "./bits";
import { FindChild } from "./find-child";
import { useCampus } from "./provider";
import { useBusy, useT } from "./use-load";
import { toast } from "./words";

type Codes = Awaited<ReturnType<typeof classCodes>>;
type Slips = Awaited<ReturnType<typeof studentSlips>>;
const site = () => `${window.location.origin}/login`;

/** Login codes: a printed slip for every child of a class, or one code again for a family that forgot its password. */
export function LoginCodes({ learnerId, setLearnerId }: { learnerId: string; setLearnerId: (id: string) => void }) {
  const { ws, school, save } = useCampus();
  const { hi, t } = useT();
  const schoolId = school!.id;
  const labels = [...new Set(ws.learners.filter((row) => row.schoolId === schoolId).map((row) => row.classLabel))].sort(classSort);
  const [klass, setKlass] = useState(labels[0] ?? "");
  const [role, setRole] = useState<"parent" | "student">("parent");
  const [codes, setCodes] = useState<Codes | null>(null);
  const [kids, setKids] = useState<Slips | null>(null);
  const [one, setOne] = useState<{ code: string; role: string; id: string } | null>(null);
  const { busy, run } = useBusy();
  const child = ws.learners.find((row) => row.id === learnerId);
  const words = (name: string, code: string) => (hi ? `${school!.name}\n${name} का ऐप लॉगिन\n${site()}\nOrganization ID: ${formatOrgCode(school!.orgCode)}\nकोड: ${code}\nअपना रजिस्टर्ड मोबाइल और यह कोड डालें, फिर अपना पासवर्ड बनाएँ।` : `${school!.name}\nApp login for ${name}\n${site()}\nOrganization ID: ${formatOrgCode(school!.orgCode)}\nCode: ${code}\nEnter your registered mobile and this code, then make your own password.`);
  return (
    <>
      <Card className="no-print">
        <h2 className="text-lg">{t("Login slips for a whole class", "पूरी कक्षा की लॉगिन पर्चियाँ")}</h2>
        <p className="mt-1 text-sm text-muted">{role === "student" ? t("A student needs only the register number, class and birth date. Children without a number get one now.", "विद्यार्थी को सिर्फ़ रजिस्टर नंबर, कक्षा और जन्म तिथि चाहिए। जिनका नंबर नहीं है, उन्हें अभी मिल जाएगा।") : t("One slip for each child who has no login yet. Print them, cut them, and send them home.", "जिस बच्चे का लॉगिन नहीं बना, उसकी एक पर्ची। प्रिंट करें, काटें और घर भेजें।")}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Pick label={t("Class", "कक्षा")} items={labels.map((label) => [label, label] as const)} value={klass} onChange={(next) => { setKlass(next); setCodes(null); setKids(null); }} />
          <Pick label={t("For", "किसके लिए")} items={[["parent", t("Parents", "अभिभावक")], ["student", t("Students", "विद्यार्थी")]]} value={role} onChange={(next) => { setRole(next as "parent" | "student"); setCodes(null); setKids(null); }} />
        </div>
        <Btn className="mt-3 w-full" disabled={busy || !klass} onClick={() => void run(async () => { if (role === "student") setKids(await studentSlips({ data: { schoolId, classLabel: klass } })); else setCodes(await classCodes({ data: { schoolId, classLabel: klass, role } })); })}>{t("Make the slips", "पर्चियाँ बनाएँ")}</Btn>
      </Card>
      {kids ? (
        <section className="mt-3">
          <div className="no-print mb-2 flex items-center justify-between gap-3"><h2 className="text-lg">{hi ? `${kids.slips.length} पर्चियाँ` : `${kids.slips.length} slips`}</h2>{kids.slips.length ? <Btn kind="line" onClick={() => window.print()}>{t("Print slips", "पर्चियाँ प्रिंट करें")}</Btn> : null}</div>
          {kids.slips.some((slip) => !slip.born && !slip.hasLogin) ? <p className="no-print mb-2 rounded-xl bg-yellow-tint p-3 text-sm">{t("No birth date in the record, so these need a code from below:", "रिकॉर्ड में जन्म तिथि नहीं है, इन्हें नीचे से कोड दें:")} {kids.slips.filter((slip) => !slip.born && !slip.hasLogin).slice(0, 20).map((slip) => slip.name).join(", ")}</p> : null}
          <div className="print-cards grid gap-2 sm:grid-cols-2">
            {kids.slips.map((slip) => (
              <article key={slip.id} className="rounded-xl border border-dashed border-[#56617f] bg-white p-3 text-[#17224d]">
                <p className="text-sm">{kids.school}</p>
                <p className="text-lg leading-tight font-bold">{slip.name} <span className="text-base font-normal">{klass}-{slip.section}, {slip.rollNo}</span></p>
                <p className="mt-1 text-sm">{site()}</p>
                <p className="text-sm">{t("Organization ID", "ऑर्ग. आईडी")} <strong>{kids.org}</strong></p>
                <p className="mt-1">{t("Register number", "रजिस्टर नंबर")} <strong className="text-xl tracking-wide">{slip.register}</strong></p>
                <p className="text-sm">{slip.hasLogin ? t("Login is made. Use the password.", "लॉगिन बना हुआ है। पासवर्ड डालें।") : t("First time: class and date of birth.", "पहली बार: कक्षा और जन्म तिथि।")}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {codes ? (
        <section className="mt-3">
          <div className="no-print mb-2 flex items-center justify-between gap-3"><h2 className="text-lg">{hi ? `${codes.slips.length} पर्चियाँ` : `${codes.slips.length} slips`}</h2>{codes.slips.length ? <Btn kind="line" onClick={() => window.print()}>{t("Print slips", "पर्चियाँ प्रिंट करें")}</Btn> : null}</div>
          {codes.noPhone.length ? <p className="no-print mb-2 rounded-xl bg-yellow-tint p-3 text-sm">{t("No 10-digit parent mobile, so no code:", "10 अंकों का मोबाइल नहीं है, इसलिए कोड नहीं बना:")} {codes.noPhone.slice(0, 20).join(", ")}</p> : null}
          {!codes.slips.length && !codes.noPhone.length ? <p className="rounded-card bg-mint p-4">{t("Everyone in this class already has a login.", "इस कक्षा में सबका लॉगिन बन चुका है।")}</p> : null}
          <div className="print-cards grid gap-2 sm:grid-cols-2">
            {codes.slips.map((slip) => {
              const link = whatsAppLink(slip.phone, words(slip.name, slip.code));
              return (
                <article key={slip.id} className="rounded-xl border border-dashed border-[#56617f] bg-white p-3 text-[#17224d]">
                  <p className="text-sm">{codes.school}</p>
                  <p className="text-lg leading-tight font-bold">{slip.name} <span className="text-base font-normal">{klass}-{slip.section}, {slip.rollNo}</span></p>
                  <p className="mt-1 text-sm">{site()}</p>
                  <p className="text-sm">{t("Organization ID", "ऑर्ग. आईडी")} <strong>{codes.org}</strong></p>
                  <p className="text-sm">{t("Mobile ending", "मोबाइल के अंत में")} <strong>{slip.phone.slice(-4)}</strong></p>
                  <p className="mt-1 text-xl font-bold tracking-wider select-all">{slip.code}</p>
                  {link ? <a className="no-print mt-1 inline-flex min-h-11 items-center font-semibold text-[#1d4fa3]" href={link} target="_blank" rel="noreferrer">{t("Send on WhatsApp", "व्हाट्सऐप पर भेजें")}</a> : null}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}
      <Card className="no-print mt-3">
        <h2 className="text-lg">{t("One family, or a forgotten password", "एक परिवार, या भूला पासवर्ड")}</h2>
        <p className="mt-1 mb-2 text-sm text-muted">{t("With a new code they make a new password. The old password stops then.", "नए कोड से वे नया पासवर्ड बनाते हैं। पुराना तब बंद हो जाता है।")}</p>
        <FindChild value={learnerId} onChange={(id) => { setLearnerId(id); setOne(null); }} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["parent", "student"] as const).map((who) => <Btn key={who} kind="line" disabled={!child} onClick={() => void save({ type: "invite.create", schoolId, role: who, learnerId }).then((result) => { if (result?.inviteCode) setOne({ code: result.inviteCode, role: who, id: learnerId }); else if (!result) toast.error(t("The code was not made.", "कोड नहीं बना।")); })}>{who === "parent" ? t("Code for parent", "अभिभावक का कोड") : t("Code for student", "विद्यार्थी का कोड")}</Btn>)}
        </div>
        {one && child && one.id === child.id ? (
          <div className="mt-3 rounded-xl bg-mint p-3">
            <p className="text-xl font-bold tracking-wider break-all select-all">{one.code}</p>
            <p className="text-sm">{t(`For ${child.name}'s ${one.role}. Works once, for 7 days, with the mobile ending ${child.guardianPhone.slice(-4) || "…"}.`, `${child.name} के ${one.role === "parent" ? "अभिभावक" : "लॉगिन"} के लिए। एक बार, 7 दिन तक, ${child.guardianPhone.slice(-4) || "…"} वाले मोबाइल से चलेगा।`)}</p>
            {whatsAppLink(child.guardianPhone, "x") ? <a className="inline-flex min-h-11 items-center font-semibold text-green" href={whatsAppLink(child.guardianPhone, words(child.name, one.code))!} target="_blank" rel="noreferrer">{t("Send on WhatsApp", "व्हाट्सऐप पर भेजें")}</a> : null}
          </div>
        ) : null}
      </Card>
    </>
  );
}
