import assert from "node:assert/strict";
import test from "node:test";
import {
  availableRoles,
  canFound,
  dataTier,
  familyMaySeeNotice,
  lessonsFor,
  mayBootstrapAdmin,
  messageRole,
  seesClassRow,
  seesOfficeData,
  parseAction,
  planForCount,
  safetyReply,
  scoreQuiz,
  stageOf,
  teacherSeesClass,
  tierForRole,
  visibleLearners,
  visibleLearnersForRole,
  submitsAsSelf,
  writesAllowed,
  maySeeActivity,
} from "./domain.ts";
import type { Learner, Plan } from "./types.ts";

test("stage follows the age bands", () => {
  assert.equal(stageOf("UKG"), "early");
  assert.equal(stageOf("5"), "primary");
  assert.equal(stageOf("8"), "middle");
  assert.equal(stageOf("10"), "secondary");
  assert.equal(stageOf("12"), "senior");
});

test("owners can open every campus role; members cannot self-promote", () => {
  assert.deepEqual(availableRoles(true, true, []), [
    "student",
    "parent",
    "teacher",
    "school",
    "platform",
  ]);
  assert.deepEqual(availableRoles(false, false, ["teacher"]), ["teacher"]);
});

test("a parent membership cannot see another family's child", () => {
  const learners: Learner[] = [
    {
      id: "a",
      schoolId: "s",
      name: "A",
      classLabel: "5",
      section: "A",
      rollNo: "1",
      guardianName: "G",
      guardianPhone: "9000000000",
      guardianUserId: "parent-1",
      linkedUserId: null,
      boardId: "rbse",
      stream: null,
      consentOn: "2026-04-01",
      sample: false,
      dob: "",
      gender: "",
      address: "",
      motherName: "",
      previousSchool: "",
    },
    {
      id: "b",
      schoolId: "s",
      name: "B",
      classLabel: "5",
      section: "A",
      rollNo: "2",
      guardianName: "H",
      guardianPhone: "9000000001",
      guardianUserId: "parent-2",
      linkedUserId: null,
      boardId: "rbse",
      stream: null,
      consentOn: "2026-04-01",
      sample: false,
      dob: "",
      gender: "",
      address: "",
      motherName: "",
      previousSchool: "",
    },
  ];
  const seen = visibleLearners(learners, { ownerSchoolIds: [], rolesBySchool: { s: ["parent"] } }, "parent-1");
  assert.deepEqual(seen.map((row) => row.id), ["a"]);
  const asParent = visibleLearnersForRole(
    learners,
    { ownerSchoolIds: ["s"], rolesBySchool: {} },
    "parent-1",
    "parent",
  );
  assert.deepEqual(asParent.map((row) => row.id), ["a"]);
  assert.equal(submitsAsSelf("student", "student-1", "student-1"), true);
  assert.equal(submitsAsSelf("student", "student-1", "other"), false);
  assert.equal(submitsAsSelf("parent", "student-1", "parent-1"), false);
  assert.equal(submitsAsSelf("teacher", null, "teacher-1"), false);
  assert.equal(submitsAsSelf("school", null, "office"), true);
});

test("plans map to the published student bands", () => {
  const plans: Plan[] = [
    { id: "starter", name: "Starter", priceInr: 999, minStudents: 1, maxStudents: 200, blurb: "" },
    { id: "growth", name: "Growth", priceInr: 1999, minStudents: 201, maxStudents: 500, blurb: "" },
    { id: "custom", name: "Custom", priceInr: 0, minStudents: 2001, maxStudents: null, blurb: "" },
  ];
  assert.equal(planForCount(200, plans)?.id, "starter");
  assert.equal(planForCount(201, plans)?.id, "growth");
  assert.equal(planForCount(5000, plans)?.id, "custom");
});

test("founding seats are only for Dausa while slots remain", () => {
  assert.equal(canFound(" Dausa ", 3, true), true);
  assert.equal(canFound("Jaipur", 3, true), false);
  assert.equal(canFound("Dausa", 0, true), false);
});

test("safety short-circuit does not ask the model for harm methods", () => {
  const reply = safetyReply("I want to die", "en");
  assert.ok(reply?.includes("9152987821"));
  assert.equal(safetyReply("What is 1/2 of a roti?", "en"), null);
});

test("quiz scoring stays on the server key", () => {
  const result = scoreQuiz(
    [{ id: "q", answerIndex: 1, explanationEn: "because", explanationHi: "क्योंकि" }],
    [{ questionId: "q", choice: 1 }],
  );
  assert.equal(result.score, 1);
  assert.equal(result.review[0]?.correct, true);
});

test("admission without guardian consent is rejected", () => {
  assert.throws(
    () =>
      parseAction({
        type: "learner.admit",
        schoolId: "s",
        name: "A",
        classLabel: "5",
        section: "A",
        rollNo: "1",
        guardianName: "G",
        guardianPhone: "9000000000",
        stream: "",
        consent: false,
      }),
    /consent/i,
  );
});

test("attendance parser keeps the status enum", () => {
  const action = parseAction({
    type: "attendance",
    schoolId: "school-1",
    learnerId: "learner-1",
    day: "2026-12-23",
    status: "late",
  });
  assert.equal(action.type, "attendance");
});

test("class filter and stream filter do not leak the other stream", () => {
  const nodes = [
    { boardId: "rbse", stage: "senior", classLabel: "12", stream: "science", subject: "Physics" },
    { boardId: "rbse", stage: "senior", classLabel: "12", stream: "commerce", subject: "Accountancy" },
    { boardId: "both", stage: "all", classLabel: "all", stream: null, subject: "Skills" },
  ];
  const titles = lessonsFor(nodes, { classLabel: "12", stream: "science", boardId: "rbse" }).map(
    (node) => node.subject,
  );
  assert.deepEqual(titles, ["Physics", "Skills"]);
  assert.equal(teacherSeesClass("10,12", "8"), false);
  assert.equal(teacherSeesClass("*", "8"), true);
});

test("office rows stay off the family and teacher payloads", () => {
  assert.equal(seesOfficeData("desk"), true);
  assert.equal(seesOfficeData("teacher"), false);
  assert.equal(seesOfficeData("family"), false);
  assert.equal(dataTier(true, []), "desk");
  assert.equal(dataTier(false, ["school"]), "desk");
  assert.equal(dataTier(false, ["teacher", "parent"]), "teacher");
  assert.equal(dataTier(false, ["parent"]), "family");
  assert.equal(tierForRole("student", "desk"), "family");
  assert.equal(tierForRole("parent", "desk"), "family");
  assert.equal(tierForRole("teacher", "desk"), "teacher");
  assert.equal(tierForRole("school", "desk"), "desk");
  const classes = new Set(["5"]);
  assert.equal(seesClassRow("family", "5", classes), true);
  assert.equal(seesClassRow("family", "10", classes), false);
  assert.equal(seesClassRow("teacher", "10", classes), true);
});

test("a family only sees notices meant for them", () => {
  assert.equal(familyMaySeeNotice("all", ["student"]), true);
  assert.equal(familyMaySeeNotice("parents", ["student"]), false);
  assert.equal(familyMaySeeNotice("parents", ["parent"]), true);
  assert.equal(familyMaySeeNotice("students", ["parent"]), false);
  assert.equal(familyMaySeeNotice("teachers", ["parent"]), false);
});

test("message role is taken from the server, not the form", () => {
  assert.equal(messageRole("owner"), "school");
  assert.equal(messageRole("school"), "school");
  assert.equal(messageRole("teacher"), "teacher");
  assert.equal(messageRole("parent"), "parent");
  assert.equal(messageRole("student"), "student");
  const sent = parseAction({
    type: "message.send",
    schoolId: "s",
    fromRole: "school",
    learnerId: "child",
    body: "hello",
  });
  assert.equal(sent.type, "message.send");
  assert.equal("fromRole" in sent, false);
});

test("a family invite must name one child", () => {
  assert.throws(
    () => parseAction({ type: "invite.create", schoolId: "s", role: "parent" }),
    /child/i,
  );
  const created = parseAction({
    type: "invite.create",
    schoolId: "s",
    role: "student",
    learnerId: "child-1",
  });
  assert.equal(created.type, "invite.create");
  if (created.type === "invite.create") assert.equal(created.learnerId, "child-1");
});

test("a trial campus stops writes after the end date", () => {
  assert.equal(writesAllowed("trial", "2026-12-31", "2026-12-23"), true);
  assert.equal(writesAllowed("trial", "2026-12-23", "2026-12-23"), true);
  assert.equal(writesAllowed("trial", "2026-12-01", "2026-12-23"), false);
  assert.equal(writesAllowed("founding", "2026-01-01", "2026-12-23"), true);
  assert.equal(writesAllowed("active", null, "2026-12-23"), true);
  assert.equal(writesAllowed("suspended", "2026-12-31", "2026-12-23"), false);
});

test("a family timeline cannot see another child or the office", () => {
  const mine = new Set(["child-1"]);
  const classes = new Set(["5"]);
  assert.equal(maySeeActivity("family", { audience: "family", learnerId: "child-1", classLabel: null }, mine, classes), true);
  assert.equal(maySeeActivity("family", { audience: "family", learnerId: "child-2", classLabel: null }, mine, classes), false);
  assert.equal(maySeeActivity("family", { audience: "office", learnerId: null, classLabel: null }, mine, classes), false);
  assert.equal(maySeeActivity("family", { audience: "family", learnerId: null, classLabel: "8" }, mine, classes), false);
  assert.equal(maySeeActivity("teacher", { audience: "family", learnerId: "child-2", classLabel: null }, mine, classes), true);
  assert.equal(maySeeActivity("teacher", { audience: "office", learnerId: null, classLabel: null }, mine, classes), false);
  assert.equal(maySeeActivity("desk", { audience: "office", learnerId: null, classLabel: null }, mine, classes), true);
});

test("hosted databases do not crown the first signup", () => {
  assert.equal(mayBootstrapAdmin("pglite", 0, undefined), true);
  assert.equal(mayBootstrapAdmin("neon", 0, undefined), false);
  assert.equal(mayBootstrapAdmin("neon", 0, "allow-first-admin"), true);
  assert.equal(mayBootstrapAdmin("neon", 1, "allow-first-admin"), false);
});
