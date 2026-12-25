import assert from "node:assert/strict";
import test from "node:test";
import { encryptSecret, decryptSecret, keyHint } from "./crypto.ts";
import { attendanceCode, openAiRequest, readAttendanceCode } from "./qr.ts";
import {
  applyFeeMap,
  applyStaffMap,
  applyStudentMap,
  draftsFromScan,
  extractJson,
  guessFieldMap,
  guessStudentMap,
  IMPORT_ALIASES,
  maskSensitive,
  parseCsv,
  learnerBook,
  readBackup,
  shouldFallback,
  toCsv,
  upiUri,
  whatsAppLink,
  zipStore,
} from "./office.ts";

test("aadhaar-like numbers are masked", () => {
  assert.equal(maskSensitive("Aadhaar 1234 5678 9012"), "Aadhaar XXXX-XXXX-9012");
  assert.equal(maskSensitive("roll 12"), "roll 12");
});

test("csv maps columns and skips a row with no class", () => {
  const table = parseCsv("Name,Class,Father,Phone\nMeera,5,Anita,9000000012\nNoClass,,Ravi,9000000099\n");
  const mapping = guessStudentMap(table[0]);
  const result = applyStudentMap(table, mapping);
  assert.equal(result.drafts.length, 1);
  assert.equal(result.drafts[0]?.name, "Meera");
  assert.equal(result.issues.length, 1);
  assert.match(toCsv(["name"], [["=cmd"]]), /'=cmd/);
});

test("scanner json and upi links", () => {
  const parsed = extractJson("```json\n{\"rows\":[{\"name\":\"Rehan\",\"classLabel\":\"8\"}]}\n```");
  const drafts = draftsFromScan(parsed);
  assert.equal(drafts[0]?.name, "Rehan");
  assert.equal(drafts[0]?.classLabel, "8");
  assert.ok(upiUri("school@upi", "Kalyan", 150, "Fee")?.startsWith("upi://pay?"));
  assert.equal(upiUri("not a vpa", "Kalyan", 10, "Fee"), null);
  assert.ok(whatsAppLink("9000000012", "Fee due")?.includes("wa.me/919000000012"));
  assert.equal(shouldFallback(429), true);
  assert.equal(shouldFallback(400), false);
});

test("backup and zip round-trip", () => {
  const file = readBackup(JSON.stringify({ version: 1, schoolName: "A", learners: [], attendance: [], invoices: [] }));
  assert.equal(file.schoolName, "A");
  const zip = zipStore([{ name: "note.txt", data: new TextEncoder().encode("hello") }]);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
});

test("staff and fee sheets skip incomplete rows", () => {
  const staff = parseCsv("Name,Role\nAnita,Teacher\n,Clerk\n");
  const staffMap = guessFieldMap(staff[0], IMPORT_ALIASES.staff);
  const staffRows = applyStaffMap(staff, staffMap);
  assert.equal(staffRows.rows.length, 1);
  assert.equal(staffRows.rows[0]?.roleTitle, "Teacher");
  const fees = parseCsv("Student,Title,Rupees\n12,January,500\n,Fee,\n");
  const feeRows = applyFeeMap(fees, guessFieldMap(fees[0], IMPORT_ALIASES.fees));
  assert.equal(feeRows.rows.length, 1);
  assert.equal(feeRows.issues.length, 1);
});

test("keys encrypt and QR codes do not trust a edited id", () => {
  process.env.EDU_BHARAT_KEY_SECRET = "test-secret-for-unit";
  const packed = encryptSecret("sk-live-secret");
  assert.equal(packed.includes("sk-live-secret"), false);
  assert.equal(decryptSecret(packed), "sk-live-secret");
  assert.equal(keyHint("sk-live-secret"), "····cret");
  const schoolId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const learnerId = "11111111-2222-4333-8444-555555555555";
  const otherId = "11111111-2222-4333-8444-666666666666";
  const code = attendanceCode(schoolId, learnerId);
  assert.deepEqual(readAttendanceCode(code), { schoolId, learnerId });
  assert.equal(readAttendanceCode(code.replace(learnerId, otherId)), null);
  const body = openAiRequest("https://api.x.ai/v1", "grok-4.5", [{ role: "user", content: "hi" }], 20);
  assert.equal(body.url, "https://api.x.ai/v1/chat/completions");
  assert.equal(body.body.model, "grok-4.5");
  assert.equal(JSON.stringify(body.body).includes("sk-"), false);
});

test("a backup never puts one child's record on another child with the same roll number", () => {
  const book = learnerBook([
    { id: "a", name: "Aarav", classLabel: "9", section: "A", rollNo: "1" },
    { id: "b", name: "Diya", classLabel: "10", section: "A", rollNo: "1" },
    { id: "c", name: "Eshan", classLabel: "10", section: "A", rollNo: "2" },
  ]);
  assert.equal(book.find({ rollNo: "1" }), undefined);
  assert.equal(book.find({ rollNo: "2" }), "c");
  assert.equal(book.find({ rollNo: "1", classLabel: "10", section: "a", name: "diya" }), "b");
  assert.equal(book.find({ rollNo: "1", classLabel: "10", section: "A", name: "Someone else" }), undefined);
  assert.equal(book.has({ rollNo: "1", classLabel: "9", section: "A", name: "Aarav" }), true);
});
