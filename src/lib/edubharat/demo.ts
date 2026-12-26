/** The made-up school that shows how the app works. Every name, number and paper here is invented. */

export const DEMO = {
  name: "Edu Bharat Demo School", principal: "Anita Rathore", email: "demo@edubharat.app", orgCode: "100200", slug: "demo-school",
  teacher: "Neha Sharma", teacherClasses: "6,7,8", parent: "Suresh Verma", total: 1000,
} as const;

/** Only the lock of the shared demo password is here. The password itself is not in the code. */
export const DEMO_LOCK = "79bbe42992ff511d9047d3301e5bb869:d5eb1e5a2780637042dcd545a0430d0548db3294ba179053c27cfd5761cc6a4921bf6b5699dbb8f58bdb7b09aea0c10e29897dc5f07b45d83c01d85739557013";

export const DEMO_STEPS = ["people", "attendance", "fees", "marks", "classes", "papers", "office", "reports"] as const;
export type DemoStep = (typeof DEMO_STEPS)[number];

export const DEMO_CLASSES = ["LKG", "UKG", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
const BOYS = ["Vivaan", "Aditya", "Arjun", "Reyansh", "Ayaan", "Krishna", "Ishaan", "Kabir", "Shaurya", "Dhruv", "Laksh", "Rudra", "Aarush", "Dev", "Manav", "Harsh", "Yash", "Rohan", "Nikhil", "Tushar", "Gaurav", "Lokesh", "Mohit", "Naveen", "Pankaj", "Rehan", "Sahil", "Tarun", "Uday", "Varun", "Imran", "Jatin", "Kartik", "Aman", "Deepak"];
const GIRLS = ["Ananya", "Aadhya", "Diya", "Myra", "Sara", "Pari", "Navya", "Kiara", "Anika", "Meera", "Siya", "Aarohi", "Ira", "Khushi", "Lavanya", "Nisha", "Pooja", "Ritika", "Saanvi", "Tanvi", "Zoya", "Bhavya", "Garima", "Isha", "Jyoti", "Kavya", "Muskan", "Payal", "Riya", "Sneha", "Tanya", "Vidhi", "Anjali", "Divya", "Simran"];
const FATHERS = ["Rajesh", "Mahesh", "Dinesh", "Ramesh", "Mukesh", "Sunil", "Anil", "Vijay", "Sanjay", "Manoj", "Ashok", "Vinod", "Prakash", "Kailash", "Hemant", "Jagdish", "Om", "Bharat", "Salim", "Naresh", "Yogesh", "Kamal", "Satish", "Girish", "Arvind"];
const MOTHERS = ["Sunita", "Anita", "Kavita", "Rekha", "Seema", "Geeta", "Mamta", "Santosh", "Pushpa", "Kiran", "Laxmi", "Usha", "Manju", "Suman", "Shabana", "Asha", "Neelam", "Poonam", "Rajni", "Vimla"];
const LAST = ["Sharma", "Verma", "Gupta", "Saini", "Yadav", "Khan", "Choudhary", "Jangid", "Prajapat", "Kumar", "Singh", "Mali", "Nagar", "Mehra", "Pareek", "Joshi", "Tailor", "Soni", "Agarwal", "Rathore", "Meena", "Bairwa", "Gurjar", "Shekhawat", "Jain"];
const PLACES = ["Shanti Nagar", "Gandhi Colony", "Station Road", "Nehru Bazaar", "Shiv Colony", "Bus Stand Road", "Subhash Nagar", "Ganesh Vihar", "Green Park", "Old Town", "Indira Colony", "Mandi Road"];
const CATEGORIES = ["General", "General", "OBC", "OBC", "OBC", "SC", "ST", "MBC", "EWS"];
const BLOOD = ["A+", "B+", "O+", "AB+", "O+", "B+", "A-", "O-", ""];

/** Numbers starting with 50000 are not given to any Indian mobile, so a tap on Call or WhatsApp in the demo reaches nobody. */
export const demoPhone = (n: number) => `50000${String(10_000 + n).padStart(5, "0")}`;

export type Rand = () => number;
export function randomOf(seed: number): Rand {
  let state = (seed >>> 0) || 1;
  return () => { state = (state + 0x6d2b79f5) | 0; let x = Math.imul(state ^ (state >>> 15), 1 | state); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
export const pickOf = <T,>(rand: Rand, list: readonly T[]): T => list[Math.floor(rand() * list.length)]!;

export type DemoChild = {
  name: string; girl: boolean; classLabel: string; section: string; rollNo: string; father: string; mother: string; phone: string; dob: string; address: string; previous: string;
  category: string; blood: string; admissionNo: string; admitted: string; mine: boolean; photo: string; rte: boolean; needs: boolean;
};

const svg = (body: string, w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
export const asImage = (markup: string) => `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(markup)))}`;

/** A drawn face, so no real child's photo is in the demo. */
export function drawnFace(rand: Rand, girl: boolean): string {
  const back = pickOf(rand, ["#cfe3ff", "#d8f3e2", "#fde9c4", "#fbd9e2", "#e4dcfb", "#d3f0f2"]);
  const skin = pickOf(rand, ["#f0c39a", "#dba274", "#c68a5b", "#a86f45", "#e6b184"]);
  const hair = pickOf(rand, ["#1d1512", "#2b1d16", "#120f10"]);
  const hairs = girl
    ? pickOf(rand, [
      `<path d="M27 52Q22 18 50 17q28 1 23 35l3 24H24z" fill="${hair}"/>`,
      `<circle cx="24" cy="54" r="8" fill="${hair}"/><circle cx="76" cy="54" r="8" fill="${hair}"/><path d="M28 48Q24 18 50 17q26 1 22 31z" fill="${hair}"/>`,
      `<path d="M28 50Q24 18 50 17q26 1 22 33z" fill="${hair}"/><path d="M70 50q10 14 4 32" stroke="${hair}" stroke-width="7" fill="none" stroke-linecap="round"/><circle cx="74" cy="82" r="4" fill="#d6294f"/>`,
    ])
    : pickOf(rand, [`<path d="M28 46Q26 18 50 17q24 1 22 29z" fill="${hair}"/>`, `<path d="M28 46Q24 22 44 18q26-6 28 28l-6-10z" fill="${hair}"/>`, `<path d="M29 44q-3-25 21-26 24 1 21 26l-4-8q-16 4-34 0z" fill="${hair}"/>`]);
  const fringe = girl ? `<path d="M31 42q8-16 19-15 11-1 19 15-10-9-19-9-9 0-19 9z" fill="${hair}"/>` : `<path d="M31 40q6-14 20-14 14 0 18 14-8-7-20-7-10 0-18 7z" fill="${hair}"/>`;
  const smile = pickOf(rand, ["M43 63q7 6 14 0", "M42 62q8 8 16 0", "M44 64q6 4 12 0"]);
  const glasses = rand() < 0.12 ? `<g fill="none" stroke="#333" stroke-width="1.6"><circle cx="41" cy="51" r="6"/><circle cx="59" cy="51" r="6"/><path d="M47 51h6"/></g>` : "";
  return asImage(svg(`<path fill="${back}" d="M0 0h100v100H0z"/>${hairs}<path d="M20 100q2-20 30-20t30 20z" fill="#fff"/><path d="M43 70h14v12l-7 6-7-6z" fill="${skin}"/><path d="M47 85h6l2 15h-10z" fill="#17275c"/><ellipse cx="50" cy="52" rx="20" ry="22" fill="${skin}"/>${fringe}<circle cx="42" cy="51" r="2.3" fill="#20160f"/><circle cx="58" cy="51" r="2.3" fill="#20160f"/><path d="${smile}" stroke="#8a3b2c" stroke-width="2" fill="none" stroke-linecap="round"/>${glasses}`, 100, 100));
}

const age = (label: string) => (label === "LKG" ? 4 : label === "UKG" ? 5 : Number(label) + 5);

/** 1,000 children from LKG to 12. The first three are one family, and the demo login is their parent. */
export function demoRoster(rand: Rand, today: string): DemoChild[] {
  const year = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
  const rooms = DEMO_CLASSES.flatMap((label) => ["A", "B"].map((section) => ({ label, section })));
  const out: DemoChild[] = [];
  const homes: { father: string; mother: string; last: string; phone: string; address: string; category: string }[] = [];
  const two = (n: number) => String(n).padStart(2, "0");
  const mine: Record<string, string> = { "8A": "Aarav Verma", "3B": "Anaya Verma", UKGA: "Vihaan Verma" };
  let number = 2001;
  rooms.forEach(({ label, section }, at) => {
    const size = Math.floor(DEMO.total / rooms.length) + (at < DEMO.total % rooms.length ? 1 : 0);
    const own = mine[`${label}${section}`];
    const kids = Array.from({ length: size }, (_, index): Omit<DemoChild, "rollNo" | "admissionNo"> => {
      const first = Boolean(own) && index === 0;
      const girl = first ? own === "Anaya Verma" : rand() < 0.48;
      let home = homes.length > 60 && rand() < 0.14 ? pickOf(rand, homes) : null;
      if (first) home = { father: DEMO.parent, mother: "Sunita Verma", last: "Verma", phone: demoPhone(1), address: "12, Shanti Nagar, Jaipur", category: "OBC" };
      if (!home) {
        const last = pickOf(rand, LAST);
        home = { father: `${pickOf(rand, FATHERS)} ${last}`, mother: `${pickOf(rand, MOTHERS)} ${last}`, last, phone: demoPhone(homes.length + 2), address: `${1 + Math.floor(rand() * 240)}, ${pickOf(rand, PLACES)}, Jaipur`, category: pickOf(rand, CATEGORIES) };
        homes.push(home);
      }
      const joined = Math.max(0, Math.min(age(label) - 4, Math.floor(rand() * 6)));
      return {
        name: first ? own! : `${pickOf(rand, girl ? GIRLS : BOYS)} ${home.last}`, girl, classLabel: label, section, father: home.father, mother: home.mother, phone: home.phone, address: home.address, category: home.category,
        dob: `${year - age(label)}-${two(1 + Math.floor(rand() * 12))}-${two(1 + Math.floor(rand() * 28))}`, previous: rand() < 0.3 && age(label) > 6 ? pickOf(rand, ["Bal Vikas School", "Government School, Station Road", "Little Stars School", "Saraswati Bal Mandir"]) : "",
        blood: pickOf(rand, BLOOD), admitted: `${year - joined}-04-${two(1 + Math.floor(rand() * 28))}`, mine: first, photo: drawnFace(rand, girl), rte: rand() < 0.08, needs: rand() < 0.015,
      };
    });
    const [head, rest] = own ? [kids.slice(0, 1), kids.slice(1)] : [[], kids];
    [...head, ...rest.sort((a, b) => a.name.localeCompare(b.name))].forEach((kid, index) => { out.push({ ...kid, rollNo: String(index + 1), admissionNo: String(number) }); number += 1; });
  });
  return out;
}

export type DemoStaff = { name: string; role: string; subjects: string; classes: string; pay: number; joined: string; phone: string; mine: boolean };
export function demoStaff(rand: Rand, today: string): DemoStaff[] {
  const year = Number(today.slice(0, 4));
  const small = "LKG,UKG", low = "1,2,3,4,5", mid = "6,7,8", high = "9,10", top = "11,12";
  const teach: [string, string][] = [
    ["Hindi, English", small], ["Numbers, Drawing", small], ["Rhymes, Hindi", small], ["English, Numbers", small],
    ["Hindi", low], ["Hindi, EVS", low], ["English", low], ["English, Drawing", low], ["Mathematics", low], ["Mathematics, Computer", low], ["EVS", low], ["Computer, Drawing", low],
    ["Science", mid], ["English", mid], ["Hindi", mid], ["Sanskrit, Hindi", mid], ["Social Science", mid], ["Computer", `${mid},${high}`],
    ["Mathematics", high], ["Science", high], ["English", high], ["Hindi, Sanskrit", high], ["Social Science", high],
    ["Physics", top], ["Chemistry", top], ["Mathematics", top], ["Biology", top], ["English", top], ["Hindi", top],
  ];
  const others: [string, number][] = [["Vice Principal", 48000], ["Accountant", 24000], ["Office clerk", 18000], ["Librarian", 19000], ["Sports teacher", 22000], ["Lab assistant", 15000], ["Driver", 14000], ["Driver", 14000], ["Driver", 14000], ["Guard", 11000], ["Guard", 11000], ["Helper", 9500], ["Helper", 9500]];
  const used = new Set<string>([DEMO.teacher, DEMO.principal]);
  const name = () => { let next = ""; do next = `${pickOf(rand, [...FATHERS, ...MOTHERS])} ${pickOf(rand, LAST)}`; while (used.has(next)); used.add(next); return next; };
  let at = 2000;
  const row = (who: string, role: string, subjects: string, classes: string, pay: number, mine = false): DemoStaff => ({ name: who, role, subjects, classes, pay, joined: `${year - 1 - Math.floor(rand() * 9)}-07-01`, phone: demoPhone(at += 1), mine });
  return [
    row(DEMO.principal, "Principal", "", "none", 65000), row(DEMO.teacher, "Teacher", "Mathematics", DEMO.teacherClasses, 34000, true),
    ...teach.map(([subjects, classes]) => row(name(), "Teacher", subjects, classes, 20000 + (classes === top ? 16000 : classes.includes("9") ? 12000 : 4000) + Math.floor(rand() * 6) * 500)),
    ...others.map(([role, pay]) => row(name(), role, "", "none", pay)),
  ];
}

/** Rupees for three months. */
export function quarterFee(label: string): number {
  const n = Number(label);
  return !n ? 4500 : n <= 5 ? 5500 : n <= 8 ? 6500 : n <= 10 ? 8000 : 9500;
}

/** The quarters of this April-to-March year that have begun, newest last. */
export function quartersOf(today: string): { title: string; due: string }[] {
  const year = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0);
  return [["April to June", `${year}-04-01`, `${year}-04-20`], ["July to September", `${year}-07-01`, `${year}-07-20`], ["October to December", `${year}-10-01`, `${year}-10-20`], ["January to March", `${year + 1}-01-01`, `${year + 1}-01-20`]]
    .filter(([, from]) => from! <= today).map(([name, from, due]) => ({ title: `Tuition fee, ${name} ${from!.slice(0, 4)}`, due: due! }));
}

const TOPICS: [RegExp, string[]][] = [
  [/^math|^numbers/i, ["Numbers and place value", "Fractions and decimals", "Algebra: first steps", "Lines and angles", "Triangles", "Area and perimeter", "Percentage and profit", "Data and graphs"]],
  [/^science$|^evs/i, ["Food and health", "Materials around us", "Plants and leaves", "Our body", "Force and motion", "Light and shadow", "Water and weather", "Caring for nature"]],
  [/^physics/i, ["Units and measurement", "Motion in a line", "Laws of motion", "Work, energy and power", "Gravitation", "Heat", "Waves", "Current electricity"]],
  [/^chemistry/i, ["Structure of the atom", "Periodic table", "Chemical bonding", "States of matter", "Solutions", "Acids and bases", "Carbon compounds", "Practical work"]],
  [/^biology/i, ["The living world", "Cell: unit of life", "Plant life", "Human digestion", "Breathing and blood", "Genes and inheritance", "Health and disease", "Our environment"]],
  [/^social/i, ["Reading maps", "Early towns", "Our Constitution", "Rivers and soils", "Trade and markets", "The freedom struggle", "Local government", "Saving water"]],
  [/^english/i, ["Reading a story", "Nouns and pronouns", "Tenses", "Letter writing", "Poem and meaning", "Active and passive", "Paragraph writing", "Speaking practice"]],
  [/^hindi/i, ["कहानी पढ़ना", "संज्ञा और सर्वनाम", "क्रिया और काल", "पत्र लेखन", "कविता का अर्थ", "मुहावरे", "अनुच्छेद लेखन", "बोलने का अभ्यास"]],
  [/^sanskrit/i, ["वर्ण परिचय", "शब्द रूप", "धातु रूप", "संख्या", "सरल वाक्य", "श्लोक पाठ", "संधि", "अनुवाद"]],
  [/^computer/i, ["Parts of a computer", "Typing", "Files and folders", "Drawing on screen", "Writing a document", "Simple sheets", "Safe internet", "First program"]],
];
export const topicsOf = (subject: string) => TOPICS.find(([test]) => test.test(subject))?.[1] ?? ["Unit one", "Unit two", "Unit three", "Unit four", "Unit five", "Unit six"];

/** A paper that anyone can see is made up. {name} and the rest are filled by the database, one for each child. */
export const DEMO_PAPER = svg(
  `<path fill="#fffdf6" d="M0 0h600v420H0z"/><path fill="none" stroke="{ink}" stroke-width="6" d="M16 16h568v388H16z"/><g font-family="sans-serif"><text x="300" y="66" text-anchor="middle" font-size="26" font-weight="700" fill="{ink}">{title}</text><text x="300" y="92" text-anchor="middle" font-size="15" fill="#555">${DEMO.name}</text><text x="300" y="250" text-anchor="middle" font-size="96" font-weight="700" fill="#d6294f" fill-opacity=".13" transform="rotate(-18 300 230)">SAMPLE</text><g font-size="20" fill="#222"><text x="56" y="146">Name: {name}</text><text x="56" y="184">Father: {father}</text><text x="56" y="222">Mother: {mother}</text><text x="56" y="260">Date of birth: {dob}</text><text x="56" y="298">Class {class}, register number {number}</text></g><text x="56" y="346" font-size="17" fill="#444">{line}</text><text x="300" y="386" text-anchor="middle" font-size="15" font-weight="700" fill="#d6294f">Made up for the demo. This is not a real document.</text></g>`, 600, 420);
/** kind, title, line, ink, how many of 100 children have it, the first class that needs it */
export const DEMO_PAPERS: [string, string, string, string, number, number][] = [
  ["admission_form", "Admission form", "Filled and signed by the parent.", "#17275c", 92, 0], ["birth_certificate", "Birth certificate", "Copy given at admission.", "#0b7a55", 86, 0], ["aadhaar", "ID copy", "The number is hidden: XXXX XXXX XXXX", "#5a5f6e", 74, 0],
  ["marksheet", "Last marksheet", "Passed. Moved to the next class.", "#7a45d4", 66, 2], ["tc", "Old school's TC", "Conduct: good. No fee is due.", "#a86a00", 26, 2], ["caste_income", "Category certificate", "Copy given for the scholarship.", "#8a1f3a", 28, 0],
  ["bank_passbook", "Passbook, first page", "The account number is hidden.", "#0a7f90", 24, 1], ["medical", "Health card", "Eyes and teeth checked. All well.", "#c93344", 34, 0],
];

/* Drawn pictures for the album. */
const sky = (top: string, low: string) => `<path fill="${top}" d="M0 0h900v600H0z"/><path fill="${low}" d="M0 400h900v200H0z"/>`;
const person = (x: number, y: number, shirt: string, size = 1) => `<g transform="translate(${x} ${y}) scale(${size})"><circle cy="-62" r="17" fill="#c68a5b"/><path d="M-17-66q0-19 17-19t17 19q-17-9-34 0z" fill="#1d1512"/><path d="M-21 0v-28q0-16 21-16t21 16V0z" fill="${shirt}"/><path d="M-13 0h10v34h-10zM3 0h10v34H3z" fill="#17275c"/></g>`;
const row = (y: number, colors: string[], from = 130, gap = 92, size = 1) => colors.map((color, at) => person(from + at * gap, y, color, size)).join("");
const building = `<path fill="#f6e3b5" d="M180 190h540v230H180z"/><path fill="#b4491a" d="M160 190h580l-40-46H200z"/><path fill="#17275c" d="M410 320h80v100h-80z"/>${[230, 310, 530, 620].map((x) => `<path fill="#8fc1e8" d="M${x} 236h56v52h-56zM${x} 330h56v52h-56z"/>`).join("")}`;
export const DEMO_ALBUM: { title: string; art: string }[] = [
  { title: "Independence Day", art: `${sky("#bfe3f7", "#8cc98a")}${building}<path d="M450 60v130" stroke="#555" stroke-width="7"/><path fill="#ff9933" d="M453 60h96v20h-96z"/><path fill="#fff" d="M453 80h96v20h-96z"/><path fill="#138808" d="M453 100h96v20h-96z"/>${row(520, ["#fff", "#fff", "#fff", "#fff", "#fff", "#fff", "#fff", "#fff"])}` },
  { title: "Sports day race", art: `${sky("#cdeafb", "#c96a3a")}<g stroke="#fff" stroke-width="5"><path d="M0 440h900M0 500h900M0 560h900"/></g>${[["#d6294f", 200, 456], ["#1f7ae0", 420, 512], ["#f2b211", 640, 470]].map(([c, x, y]) => person(Number(x), Number(y), String(c), 1.25)).join("")}<path fill="#17275c" d="M760 250h14v300h-14zM870 250h14v300h-14z"/><path fill="#d6294f" d="M760 250h124v44H760z"/>` },
  { title: "Science fair", art: `${sky("#e9eefc", "#c9b08a")}<path fill="#8a5a2b" d="M110 380h680v26H110zM150 406h18v120h-18zM730 406h18v120h-18z"/><path fill="#6fd0c5" d="M250 300l26-60v-40h28v40l26 60q6 30-20 30h-40q-26 0-20-30z"/><circle cx="470" cy="306" r="66" fill="#f2b211"/><circle cx="470" cy="306" r="104" fill="none" stroke="#7a45d4" stroke-width="5"/><circle cx="574" cy="306" r="16" fill="#1f7ae0"/><path fill="#d4570c" d="M640 372q44-150 88 0z"/>${row(560, ["#fff", "#7a45d4", "#fff"], 260, 190, 1.1)}` },
  { title: "Tree planting", art: `${sky("#c8ecf8", "#6faa5a")}${[180, 450, 720].map((x) => `<path fill="#7a5230" d="M${x - 9} 330h18v110h-18z"/><circle cx="${x}" cy="290" r="66" fill="#2f8f4e"/><circle cx="${x + 38}" cy="316" r="40" fill="#3ba85e"/>`).join("")}${row(520, ["#f2b211", "#d6294f", "#1f7ae0", "#0b7a55"], 260, 128, 1.1)}` },
  { title: "Reading hour in the library", art: `${sky("#f3e4cb", "#b98a5a")}${[0, 1, 2].map((shelf) => `<path fill="#7a4a25" d="M80 ${150 + shelf * 92}h740v12H80z"/>${Array.from({ length: 24 }, (_, at) => `<path fill="${["#d6294f", "#17275c", "#0b7a55", "#f2b211", "#7a45d4"][(at + shelf) % 5]}" d="M${96 + at * 30} ${92 + shelf * 92 + (at % 3) * 5}h21v${58 - (at % 3) * 5}h-21z"/>`).join("")}`).join("")}${row(530, ["#fff", "#fff", "#fff", "#fff", "#fff"], 210, 122, 1.15)}` },
  { title: "Annual day dance", art: `${sky("#3a1d5c", "#8a5a2b")}<path fill="#c92f4f" d="M0 0h150q-10 220-60 400H0zM900 0H750q10 220 60 400h90z"/><path fill="#fff3b0" fill-opacity=".35" d="M450 0L250 420h400z"/>${row(500, ["#f2b211", "#ff7ab0", "#6fd0c5", "#ff9b4a", "#b48cff"], 230, 112, 1.3)}` },
];
export const albumImage = (art: string) => asImage(svg(art, 900, 600));
