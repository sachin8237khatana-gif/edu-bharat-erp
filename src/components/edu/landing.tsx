import { useRef, useState } from "react";
import { PLAN, SchoolPicture } from "./art";
import type { Say } from "./public";

type Room = { id: string; sign: [string, string]; title: [string, string]; line: [string, string]; does: [string, string][]; at: [x: number, y: number, w: number, h: number] };

/** Each place in the picture, the work done there, and the app's real screen for it (public/home/<id>-<lang>.webp). */
const extra: [string, number, number, number, number][] = [["bus", 21, 350, 140, 74], ["home", 250, 326, 130, 74]];
const spot = (id: string): Room["at"] => {
  const room = PLAN.rooms.find(([name]) => name === id);
  if (room) return [room[1], room[2], PLAN.roomW, PLAN.roomH];
  const [, x, y, w, h] = extra.find(([name]) => name === id)!;
  return [x, y, w, h];
};
const ROOM_LIST: Room[] = ([
  { id: "class", sign: ["Class", "कक्षा"], title: ["In the class", "कक्षा में"], line: ["The teacher writes on the phone or smart TV. Children open the same board at home.", "शिक्षक फ़ोन या स्मार्ट टीवी पर लिखते हैं। बच्चे वही बोर्ड घर पर खोलते हैं।"], does: [["Whiteboard", "व्हाइटबोर्ड"], ["Slides", "स्लाइड"], ["Live class", "लाइव कक्षा"], ["Homework", "गृहकार्य"]] },
  { id: "exam", sign: ["Exam", "परीक्षा"], title: ["In the exam", "परीक्षा में"], line: ["Print the OMR sheet. Take its photo, and the app counts the marks.", "ओएमआर शीट प्रिंट करें। फ़ोटो लें, अंक ऐप गिनता है।"], does: [["Question paper", "प्रश्न पत्र"], ["OMR", "ओएमआर"], ["Marks", "अंक"], ["Report card", "रिपोर्ट कार्ड"]] },
  { id: "play", sign: ["LKG, UKG", "नर्सरी"], title: ["Little children", "छोटे बच्चे"], line: ["Touch a letter and it speaks. No reading needed.", "अक्षर छुओ, वह बोलता है। पढ़ना आना ज़रूरी नहीं।"], does: [["ABC", "अ आ इ"], ["Counting", "गिनती"], ["Rhymes", "कविता"], ["Games", "खेल"]] },
  { id: "office", sign: ["Office", "दफ़्तर"], title: ["In the office", "दफ़्तर में"], line: ["Every child and teacher in one list. Papers print from the same place.", "हर बच्चा और शिक्षक एक सूची में। काग़ज़ भी यहीं से प्रिंट।"], does: [["Students", "विद्यार्थी"], ["Salary", "वेतन"], ["ID cards", "पहचान पत्र"], ["UDISE+", "यूडाइस+"]] },
  { id: "fees", sign: ["Fees", "फीस"], title: ["At the fee window", "फीस खिड़की पर"], line: ["Take the fee, print the receipt, or send it on WhatsApp.", "फीस लें, रसीद प्रिंट करें या व्हाट्सऐप पर भेजें।"], does: [["Receipt", "रसीद"], ["Part payment", "थोड़ी-थोड़ी फीस"], ["Concession", "छूट"], ["Who has to pay", "किसकी बाक़ी"]] },
  { id: "library", sign: ["Books", "किताबें"], title: ["Books", "किताबें"], line: ["Each child sees the books of their own class and board.", "हर बच्चे को अपनी कक्षा और बोर्ड की किताबें दिखती हैं।"], does: [["CBSE", "सीबीएसई"], ["RBSE", "आरबीएसई"], ["AI teacher", "एआई शिक्षक"], ["Practice", "अभ्यास"]] },
  { id: "bus", sign: ["Bus", "बस"], title: ["On the bus", "बस में"], line: ["The driver presses one button. Parents see the bus on the map.", "चालक एक बटन दबाता है। अभिभावक नक़्शे पर बस देखते हैं।"], does: [["Live map", "लाइव नक़्शा"], ["Routes", "रास्ते"]] },
  { id: "home", sign: ["Home", "घर"], title: ["At home", "घर पर"], line: ["Parents see their own child's day, pay the fee, and write to the school.", "अभिभावक अपने बच्चे का दिन देखें, फीस भरें, स्कूल को संदेश लिखें।"], does: [["Homework", "गृहकार्य"], ["Marks", "अंक"], ["Fees", "फीस"], ["Messages", "संदेश"]] },
] satisfies Omit<Room, "at">[]).map((room) => ({ ...room, at: spot(room.id) }));

/** The picture is the menu: tap a room and the phone beside it opens that room's screen. */
export function SchoolMap({ t, hi }: { t: Say; hi: boolean }) {
  const [open, setOpen] = useState("fees");
  const panel = useRef<HTMLDivElement>(null);
  const room = ROOM_LIST.find((item) => item.id === open)!;
  const say = (pair: [string, string]) => t(pair[0], pair[1]);
  const pick = (id: string) => { setOpen(id); requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); };
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:items-center lg:gap-8">
      <div className="relative -mx-4 sm:mx-auto sm:w-full sm:max-w-[34rem] sm:overflow-hidden sm:rounded-[2rem] lg:mb-8">
        <SchoolPicture open={open} className="block w-full" />
        {ROOM_LIST.map(({ id, sign, at: [x, y, w, h] }) => (
          <button key={id} type="button" aria-pressed={open === id} onClick={() => pick(id)} className="absolute flex items-start justify-center rounded-md" style={{ left: `${(x / PLAN.w) * 100}%`, top: `${(y / PLAN.h) * 100}%`, width: `${(w / PLAN.w) * 100}%`, height: `${(h / PLAN.h) * 100}%` }}>
            <span className={`mt-[-3%] rounded-lg px-2.5 text-[0.95rem] leading-[1.65] font-bold whitespace-nowrap shadow-[0_2px_0_rgb(23_34_77/0.25)] sm:text-lg ${open === id ? "bg-[#f7b733] text-[#17224d]" : "bg-[#22346f] text-white"}`}>{say(sign)}</span>
          </button>
        ))}
      </div>
      <div ref={panel} aria-live="polite" className="relative z-10 -mx-1 -mt-4 scroll-mb-3 rounded-card bg-surface p-4 shadow-lift sm:mx-auto sm:w-full sm:max-w-[34rem] lg:mx-0 lg:mt-0 lg:mb-8">
        <div className="lg:min-h-48">
          <h2 className="text-2xl">{say(room.title)}</h2>
          <p className="mt-1 text-lg leading-snug">{say(room.line)}</p>
          <ul className="mt-2.5 flex flex-wrap gap-1.5">{room.does.map((pair) => <li key={pair[0]} className="rounded-full bg-mint px-3 py-1 text-[0.95rem] font-medium text-green">{say(pair)}</li>)}</ul>
        </div>
        <div className="mx-auto mt-4 h-74 w-66 max-w-full overflow-hidden lg:h-92 rounded-t-[1.9rem] border-[7px] border-b-0 border-[#17224d] bg-[#eff3f9]">
          <img key={`${room.id}${hi}`} src={`/home/${room.id}-${hi ? "hi" : "en"}.webp`} width={390} height={600} alt={t(`The app's screen: ${room.title[0]}`, `ऐप की स्क्रीन: ${room.title[1]}`)} className="land-in block w-full" />
        </div>
      </div>
    </div>
  );
}
