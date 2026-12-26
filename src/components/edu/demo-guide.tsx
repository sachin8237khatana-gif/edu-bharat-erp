import { useState } from "react";
import { BookOpen, Bus, ChevronDown, ChevronRight, ChevronUp, GraduationCap, School, Users, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/edubharat/types";
import { IconTile } from "./bits";
import { groupsFor, hueOf } from "./nav";
import { useCampus } from "./provider";
import { useT } from "./use-load";

const PEOPLE: [Role, string, string, LucideIcon][] = [["school", "Principal", "प्रधानाचार्य", School], ["teacher", "Teacher", "शिक्षक", BookOpen], ["parent", "Parent", "अभिभावक", Users], ["student", "Student", "विद्यार्थी", GraduationCap], ["driver", "Driver", "चालक", Bus]];

const WHO: Partial<Record<Role, [string, string]>> = {
  school: ["You are Anita Rathore, the principal. The office sees the whole school.", "आप प्रधानाचार्य अनीता राठौड़ हैं। दफ़्तर को पूरा स्कूल दिखता है।"],
  teacher: ["You are Neha Sharma, the maths teacher. She sees only her own classes: 6, 7 and 8.", "आप गणित की शिक्षक नेहा शर्मा हैं। इन्हें सिर्फ़ अपनी कक्षाएँ दिखती हैं: 6, 7 और 8।"],
  parent: ["You are Suresh Verma, father of Aarav, Anaya and Vihaan. He sees only his own children.", "आप आरव, अनाया और विहान के पिता सुरेश वर्मा हैं। इन्हें सिर्फ़ अपने बच्चे दिखते हैं।"],
  student: ["You are Aarav Verma of class 8 A.", "आप कक्षा 8 A के आरव वर्मा हैं।"],
  driver: ["You drive the school bus. Press the button and parents see the bus on the map.", "आप स्कूल बस चलाते हैं। बटन दबाते ही अभिभावकों को बस नक़्शे पर दिखती है।"],
};

/** One job each, in the order a school day goes. */
const TRY: Partial<Record<Role, [section: string, en: string, hi: string][]>> = {
  school: [
    ["insights", "See the whole school in numbers, for a day, a month or the year", "एक दिन, महीने या साल का पूरा हाल देखें"],
    ["fees", "Take a fee and open its receipt", "फीस लें और उसकी रसीद खोलें"],
    ["absence", "Find who is absent most, and open the child's full file", "कौन सबसे ज़्यादा अनुपस्थित है देखें, और बच्चे की पूरी फ़ाइल खोलें"],
    ["admit", "Approve a new admission form", "प्रवेश का नया फ़ॉर्म मंज़ूर करें"],
    ["timetable", "Make the whole school's timetable in one tap", "एक टैप में पूरे स्कूल की समय-सारणी बनाएँ"],
    ["staff", "Pay a salary and see its slip", "वेतन दें और पर्ची देखें"],
    ["certificates", "Give a transfer certificate or a bonafide", "टीसी या बोनाफ़ाइड दें"],
    ["website", "Open the school's own web page", "स्कूल की अपनी वेबसाइट देखें"],
  ],
  teacher: [
    ["class", "Take the attendance of class 8", "कक्षा 8 की हाज़िरी लें"], ["homework", "Give homework and check what children sent", "गृहकार्य दें और बच्चों का भेजा काम जाँचें"], ["marks", "Fill marks subject by subject", "विषय के हिसाब से अंक भरें"],
    ["live", "Take a live class with slides", "स्लाइड के साथ लाइव कक्षा लें"], ["doubts", "Answer a student's question", "विद्यार्थी के सवाल का जवाब दें"], ["omr", "See the OMR test that is already checked", "जाँची हुई ओएमआर शीट देखें"], ["mywork", "See your periods and ask for leave", "अपनी घंटियाँ देखें और छुट्टी माँगें"],
  ],
  parent: [
    ["fees", "See the fee that is due and old receipts", "बाक़ी फीस और पुरानी रसीदें देखें"], ["exams", "Open the report card", "रिपोर्ट कार्ड खोलें"], ["leave", "Send a leave note", "छुट्टी का नोट भेजें"],
    ["messages", "Write to the teacher", "शिक्षक को लिखें"], ["more", "See where the bus is", "बस कहाँ है देखें"], ["daily", "Choose a time for the parents' meeting", "अभिभावक बैठक का समय चुनें"], ["papers", "See your child's papers", "बच्चे के काग़ज़ात देखें"],
  ],
  student: [
    ["learn", "Open a lesson and do the practice", "पाठ खोलें और अभ्यास करें"], ["live", "Join the live class", "लाइव कक्षा में जुड़ें"], ["doubts", "Ask your teacher a question", "शिक्षक से सवाल पूछें"],
    ["lessons", "See the teacher's board and slides", "शिक्षक का बोर्ड और स्लाइड देखें"], ["exams", "See the date sheet and your marks", "परीक्षा की तारीख़ें और अपने अंक देखें"], ["timetable", "See today's periods", "आज की घंटियाँ देखें"],
  ],
};

/** The strip on top of the demo school: one login, five people. */
export function DemoStrip({ home }: { home: boolean }) {
  const { ws, save, setSection, busy } = useCampus();
  const { hi, t } = useT();
  // Open on the first screen, folded on every other one, until the person taps it.
  const [picked, setPicked] = useState<boolean | null>(null);
  const open = picked ?? home;
  const role = ws.profile.activeRole;
  const line = WHO[role];
  const jobs = TRY[role] ?? [];
  const icons = new Map(groupsFor(role, "en").flatMap((group) => group.items).map((item) => [item.id, item.icon]));
  return (
    <section aria-label={t("Demo school", "डेमो स्कूल")} className="no-print border-b border-line bg-yellow-tint">
      <div className="mx-auto max-w-7xl px-4 py-3">
        <p className="font-semibold">{t("This is the demo school. See it as:", "यह डेमो स्कूल है। किसकी नज़र से देखें:")}</p>
        <div className="mt-2 grid grid-cols-5 gap-1.5 sm:max-w-xl">
          {PEOPLE.map(([id, en, hindi, Icon]) => (
            <button key={id} type="button" disabled={busy} aria-pressed={role === id} onClick={() => { if (role !== id) void save({ type: "profile", activeRole: id }).then(() => { setSection(id === "school" ? "overview" : id === "teacher" ? "today" : id === "driver" ? "bus" : "home"); setPicked(null); }); }} className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl border px-0.5 text-center text-[0.8rem] leading-tight font-semibold sm:text-sm ${role === id ? "border-navy bg-navy text-white" : "border-line bg-surface"}`}>
              <Icon aria-hidden className="h-5 w-5" /><span className="max-w-full truncate">{hi ? hindi : en}</span>
            </button>
          ))}
        </div>
        {line ? <p className="mt-2 text-sm">{t(...line)}</p> : null}
        {jobs.length ? (
          <button type="button" aria-expanded={open} onClick={() => setPicked(!open)} className="flex min-h-11 items-center gap-1 font-semibold text-blue">{open ? t("Hide the list of things to try", "आज़माने की सूची छिपाएँ") : t("What should I try?", "क्या-क्या आज़माऊँ?")}{open ? <ChevronUp aria-hidden className="h-4 w-4" /> : <ChevronDown aria-hidden className="h-4 w-4" />}</button>
        ) : null}
        {open && jobs.length ? (
          <ol className="grid gap-1.5 sm:grid-cols-2">
            {jobs.map(([section, en, hindi]) => (
              <li key={section}>
                <button type="button" onClick={() => { setSection(section); setPicked(null); }} className="flex min-h-13 w-full items-center gap-3 rounded-xl bg-surface px-3 py-2 text-left leading-snug font-medium">
                  <IconTile icon={icons.get(section) ?? BookOpen} hue={hueOf(section)} className="h-9 w-9 shrink-0 rounded-[0.7rem]" /><span className="min-w-0 flex-1">{hi ? hindi : en}</span><ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                </button>
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </section>
  );
}
