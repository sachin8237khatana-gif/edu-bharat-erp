export const PRINCE_DEMO = {
  schoolName: "Prince School",
  city: "Dausa",
  officeEmail: "office.prince@edubharat.app",
  principal: "Rakesh Sharma",
  childName: "Aarav Meena",
  mobile: "9876500100",
  classLabel: "8",
  section: "A",
  rollNo: "1",
} as const;

const FIRST = [
  "Vivaan", "Aditya", "Vihaan", "Arjun", "Reyansh", "Ayaan", "Krishna", "Ishaan",
  "Kabir", "Shaurya", "Dhruv", "Laksh", "Yuvan", "Rudra", "Aarush", "Dev",
  "Ananya", "Aadhya", "Diya", "Myra", "Sara", "Aanya", "Pari", "Navya",
  "Kiara", "Anika", "Meera", "Siya", "Aarohi", "Ira", "Khushi", "Lavanya",
  "Nisha", "Pooja", "Ritika", "Saanvi", "Tanvi", "Vanya", "Zoya", "Bhavya",
];

const LAST = [
  "Sharma", "Verma", "Gupta", "Saini", "Yadav", "Khan", "Gurjar", "Choudhary",
  "Jangid", "Bairwa", "Mahawar", "Sain", "Prajapat", "Jat", "Kumar", "Singh",
  "Mali", "Nagar", "Khatana", "Bunkar", "Mehra", "Pareek", "Joshi", "Tailor", "Sonwal",
];

export type PrinceStudent = {
  name: string;
  classLabel: string;
  section: string;
  rollNo: string;
  guardianName: string;
  guardianPhone: string;
  feePaise: number;
  feeStatus: "paid" | "pending";
  attendance: "present" | "absent" | "late";
  marks: number;
};

/** 1,000 generated students. Aarav Meena in 8-A is the child used for the family login. */
export function princeRoster(): PrinceStudent[] {
  const rows: PrinceStudent[] = [];
  let index = 0;
  for (let klass = 1; klass <= 10; klass += 1) {
    for (const section of ["A", "B"]) {
      for (let roll = 1; roll <= 50; roll += 1) {
        const special = klass === 8 && section === "A" && roll === 1;
        const first = FIRST[index % FIRST.length];
        const last = LAST[Math.floor(index / FIRST.length) % LAST.length];
        rows.push({
          name: special ? PRINCE_DEMO.childName : `${first} ${last}`,
          classLabel: String(klass),
          section,
          rollNo: String(roll),
          guardianName: special ? "Smt. Kamla Meena" : `Shri ${last}`,
          guardianPhone: special ? PRINCE_DEMO.mobile : `9${String(100000000 + index).slice(0, 9)}`,
          feePaise: klass * 40000,
          feeStatus: special || roll % 5 === 0 ? "pending" : "paid",
          attendance: special || roll % 11 === 0 ? "absent" : roll % 17 === 0 ? "late" : "present",
          marks: special ? 9 : 8 + (roll % 13),
        });
        index += 1;
      }
    }
  }
  return rows;
}
