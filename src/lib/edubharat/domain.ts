import type {
  Action,
  Lang,
  Learner,
  Plan,
  QuestionPublic,
  Role,
  Stage,
} from "./types";

export const AI_DAILY_CAP = 20;
export const FOUNDING_LIMIT = 10;

const ROLES: Role[] = ["student", "parent", "teacher", "school", "platform", "driver"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function stageOf(classLabel: string): Stage {
  const c = classLabel.trim().toUpperCase();
  if (["PLAY", "PLAYSCHOOL", "NURSERY", "LKG", "UKG"].includes(c)) return "early";
  const n = Number(c);
  if (n >= 1 && n <= 5) return "primary";
  if (n >= 6 && n <= 8) return "middle";
  if (n >= 9 && n <= 10) return "secondary";
  return "senior";
}

export function availableRoles(
  isPlatformAdmin: boolean,
  ownsASchool: boolean,
  membershipRoles: Role[],
): Role[] {
  const set = new Set<Role>();
  if (isPlatformAdmin) set.add("platform");
  if (ownsASchool) {
    set.add("school");
    set.add("teacher");
    set.add("parent");
    set.add("student");
  }
  for (const role of membershipRoles) {
    if (ROLES.includes(role) && role !== "platform") set.add(role);
  }
  if (set.size === 0) set.add("school");
  return ROLES.filter((role) => set.has(role));
}

export type Access = {
  ownerSchoolIds: string[];
  rolesBySchool: Record<string, Role[]>;
};

export function visibleLearners(learners: Learner[], access: Access, userId: string): Learner[] {
  return learners.filter((learner) => {
    if (access.ownerSchoolIds.includes(learner.schoolId)) return true;
    const roles = access.rolesBySchool[learner.schoolId] ?? [];
    if (roles.includes("school") || roles.includes("teacher")) return true;
    if (roles.includes("parent") && learner.guardianUserId === userId) return true;
    if (roles.includes("student") && learner.linkedUserId === userId) return true;
    return false;
  });
}

/** Parent and student workspaces only receive the child linked to this login. */
export function visibleLearnersForRole(
  learners: Learner[],
  access: Access,
  userId: string,
  activeRole: Role,
): Learner[] {
  const rows = visibleLearners(learners, access, userId);
  if (activeRole === "parent") return rows.filter((learner) => learner.guardianUserId === userId);
  if (activeRole === "student") return rows.filter((learner) => learner.linkedUserId === userId);
  if (activeRole === "driver") return [];
  return rows;
}

/** Homework, quizzes and the planner are submitted by that student, or by the school office. */
/** Homework, quizzes and the planner are submitted by that student, or by the school office. */
export function submitsAsSelf(role: string, linkedUserId: string | null, userId: string): boolean {
  if (role === "owner" || role === "school") return true;
  return role === "student" && linkedUserId === userId;
}

/** Founding and active campuses stay open. A trial closes after trial_ends_on. */
export function writesAllowed(status: string, trialEndsOn: string | null, today: string): boolean {
  if (status === "suspended") return false;
  if (status === "founding" || status === "active") return true;
  if (status !== "trial") return false;
  if (!trialEndsOn) return true;
  return trialEndsOn >= today;
}

/** Command Center lines a role may see. Office lines never reach a family or a teacher. */
export function maySeeActivity(
  tier: "family" | "teacher" | "desk",
  event: { audience: "family" | "staff" | "office"; learnerId: string | null; classLabel: string | null },
  learnerIds: ReadonlySet<string>,
  classLabels: ReadonlySet<string>,
): boolean {
  if (tier === "desk") return true;
  if (event.audience === "office") return false;
  if (tier === "teacher") return true;
  if (event.audience !== "family") return false;
  if (event.learnerId) return learnerIds.has(event.learnerId);
  if (event.classLabel) return classLabels.has(event.classLabel);
  return true;
}

export function planForCount(count: number, plans: Plan[]): Plan | null {
  const sorted = [...plans].sort((a, b) => a.minStudents - b.minStudents);
  return (
    sorted.find(
      (plan) => count >= plan.minStudents && (plan.maxStudents == null || count <= plan.maxStudents),
    ) ?? null
  );
}

export function canFound(district: string, slotsLeft: number, optIn: boolean): boolean {
  return optIn && slotsLeft > 0 && district.trim().toLowerCase() === "dausa";
}

export function inr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function safetyReply(message: string, lang: Lang): string | null {
  const text = message.toLowerCase();
  if (/(suicid|kill myself|want to die|self-harm|आत्महत्या|मरना चाह)/i.test(text)) {
    return lang === "hi"
      ? "तुम अकेले नहीं हो। अभी किसी माता-पिता, शिक्षक या भरोसेमंद बड़े को बताओ। iCall 9152987821 और AASRA 9820466726 पर बात कर सकते हो। मैं नुकसान का तरीका नहीं बताऊँगा।"
      : "You are not alone. Tell a parent, teacher, or another adult you trust right now. You can call iCall on 9152987821 or AASRA on 9820466726. I will not describe ways to get hurt.";
  }
  if (/\b(porn|nude|nudes|sext|sex video|नग्न)\b/i.test(text)) {
    return lang === "hi"
      ? "यह स्कूल का सहायक है। मैं इस तरह की बात नहीं करूँगा। पढ़ाई का सवाल पूछो।"
      : "This is a school assistant. I will not go into that. Ask a study question instead.";
  }
  return null;
}

export type ScoreQuestion = {
  id: string;
  answerIndex: number;
  explanationEn: string;
  explanationHi: string;
};

export function scoreQuiz(
  questions: ScoreQuestion[],
  answers: { questionId: string; choice: number }[],
) {
  let score = 0;
  const review = questions.map((question) => {
    const choice = answers.find((answer) => answer.questionId === question.id)?.choice ?? -1;
    const correct = choice === question.answerIndex;
    if (correct) score += 1;
    return {
      id: question.id,
      correct,
      choice,
      answerIndex: question.answerIndex,
      explanationEn: question.explanationEn,
      explanationHi: question.explanationHi,
    };
  });
  return { score, total: questions.length, review };
}

export function lessonsFor<T extends { boardId: string; stage: string; classLabel: string; stream: string | null; subject: string }>(
  nodes: T[],
  learner: { classLabel: string; stream: string | null; boardId: string },
): T[] {
  const stage = stageOf(learner.classLabel);
  return nodes.filter((node) => {
    const boardOk = node.boardId === "both" || node.boardId === learner.boardId;
    if (!boardOk) return false;
    if (node.subject === "Skills") return node.stage === "all" || node.stage === stage || node.classLabel === "all";
    if (node.classLabel !== learner.classLabel) return false;
    if (node.stream && node.stream !== learner.stream) return false;
    return true;
  });
}

export function teacherSeesClass(assigned: string, classLabel: string): boolean {
  if (!assigned || assigned.trim() === "*") return true;
  return assigned.split(",").map((part) => part.trim()).includes(classLabel);
}

/** How much of one campus this login may receive. Owner and school office see operations. Teachers see classes, not payroll. Everyone else sees only linked children. */
export type DataTier = "desk" | "teacher" | "family";

export function dataTier(isOwner: boolean, roles: readonly string[]): DataTier {
  if (isOwner || roles.includes("school")) return "desk";
  if (roles.includes("teacher")) return "teacher";
  return "family";
}

/** Payroll, stock, expenses and office documents stay on the school desk. */
export function seesOfficeData(tier: DataTier): boolean {
  return tier === "desk";
}

/** The open workspace, not the highest membership, decides what this response may include. */
export function tierForRole(activeRole: Role, membershipTier: DataTier): DataTier {
  if (activeRole === "student" || activeRole === "parent" || activeRole === "driver") return "family";
  if (activeRole === "teacher") return membershipTier === "family" ? "family" : "teacher";
  return membershipTier;
}

export function seesClassRow(tier: DataTier, classLabel: string, allowedClasses: ReadonlySet<string>): boolean {
  if (tier === "desk" || tier === "teacher") return true;
  return allowedClasses.has(classLabel);
}

export function familyMaySeeNotice(audience: string, roles: readonly string[]): boolean {
  const value = audience.trim().toLowerCase();
  if (value === "all" || value === "everyone" || value === "") return true;
  if (value === "parents" || value === "parent" || value === "families") return roles.includes("parent");
  if (value === "students" || value === "student") return roles.includes("student");
  return false;
}

/** The stored sender is the server role, never the role the phone claimed. */
export function messageRole(
  role: "owner" | "school" | "teacher" | "parent" | "student",
): "school" | "teacher" | "parent" | "student" {
  if (role === "owner" || role === "school") return "school";
  return role;
}

/**
 * Preview (embedded database) still promotes the first account so the walkthrough works.
 * A hosted database does not, unless EDU_BHARAT_BOOTSTRAP is exactly `allow-first-admin`.
 */
export function mayBootstrapAdmin(
  source: "neon" | "pglite",
  existingAdmins: number,
  bootstrapFlag: string | undefined,
): boolean {
  if (existingAdmins > 0) return false;
  if (source === "pglite") return true;
  return bootstrapFlag === "allow-first-admin";
}

export const INVITE_HOUR_CAP = 60;
export const INVITE_FAIL_CAP = 8;

function str(value: unknown, max: number, field: string): string {
  if (typeof value !== "string") throw new Error(`${field} is required`);
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`${field} is required`);
  if (trimmed.length > max) throw new Error(`${field} is too long`);
  return trimmed;
}

function opt(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function bool(value: unknown): boolean {
  return value === true;
}

function num(value: unknown, field: string, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`${field} is out of range`);
  return Math.round(n);
}

function day(value: unknown, field: string): string {
  const text = str(value, 10, field);
  if (!DAY.test(text)) throw new Error(`${field} must be YYYY-MM-DD`);
  return text;
}

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object") throw new Error("Invalid request");
  return input as Record<string, unknown>;
}

export function parseAction(input: unknown): Action {
  const body = record(input);
  const type = str(body.type, 40, "type");
  const schoolId = () => str(body.schoolId, 80, "school");
  switch (type) {
    case "profile": {
      const action: Extract<Action, { type: "profile" }> = { type: "profile" };
      if (body.language === "en" || body.language === "hi") action.language = body.language;
      if (body.theme === "light" || body.theme === "dark") action.theme = body.theme;
      if (typeof body.activeRole === "string" && ROLES.includes(body.activeRole as Role)) {
        action.activeRole = body.activeRole as Role;
      }
      if (typeof body.activeSchoolId === "string") action.activeSchoolId = body.activeSchoolId.slice(0, 80);
      if (typeof body.activeLearnerId === "string") action.activeLearnerId = body.activeLearnerId.slice(0, 80);
      if (typeof body.displayName === "string") action.displayName = str(body.displayName, 80, "name");
      if (typeof body.notifyHomework === "boolean") action.notifyHomework = body.notifyHomework;
      if (typeof body.notifyAttendance === "boolean") action.notifyAttendance = body.notifyAttendance;
      if (typeof body.notifyFees === "boolean") action.notifyFees = body.notifyFees;
      if (typeof body.notifyExams === "boolean") action.notifyExams = body.notifyExams;
      if (typeof body.lowData === "boolean") action.lowData = body.lowData;
      if (typeof body.sampleAck === "boolean") action.sampleAck = body.sampleAck;
      if (typeof body.schoolId === "string") action.schoolId = body.schoolId.slice(0, 80);
      return action;
    }
    case "attendance":
      if (body.status !== "present" && body.status !== "absent" && body.status !== "late") {
        throw new Error("Attendance status is invalid");
      }
      return {
        type,
        schoolId: schoolId(),
        learnerId: str(body.learnerId, 80, "student"),
        day: day(body.day, "day"),
        status: body.status,
      };
    case "homework.create":
      return {
        type,
        schoolId: schoolId(),
        title: str(body.title, 140, "title"),
        subject: str(body.subject, 80, "subject"),
        classLabel: str(body.classLabel, 20, "class"),
        dueOn: day(body.dueOn, "due date"),
        instructions: str(body.instructions, 2000, "instructions"),
      };
    case "homework.submit": {
      const attachmentData = opt(body.attachmentData, 160_000);
      if (attachmentData && !attachmentData.startsWith("data:image/")) {
        throw new Error("Only a small photo can be attached");
      }
      return {
        type,
        schoolId: schoolId(),
        homeworkId: str(body.homeworkId, 80, "homework"),
        learnerId: str(body.learnerId, 80, "student"),
        note: str(body.note, 4000, "answer"),
        attachmentName: opt(body.attachmentName, 120),
        attachmentData,
      };
    }
    case "homework.review":
      if (body.status !== "returned" && body.status !== "accepted") throw new Error("Review status is invalid");
      return {
        type,
        schoolId: schoolId(),
        submissionId: str(body.submissionId, 80, "submission"),
        feedback: str(body.feedback, 2000, "feedback"),
        status: body.status,
      };
    case "notice.create":
      return {
        type,
        schoolId: schoolId(),
        title: str(body.title, 140, "title"),
        body: str(body.body, 4000, "notice"),
        audience: str(body.audience, 20, "audience"),
        urgent: bool(body.urgent),
      };
    case "fee.create":
      return {
        type,
        schoolId: schoolId(),
        learnerId: str(body.learnerId, 80, "student"),
        title: str(body.title, 140, "fee title"),
        amountRupees: num(body.amountRupees, "amount", 1, 500000),
      };
    case "fee.pay":
      return {
        type,
        schoolId: schoolId(),
        invoiceId: str(body.invoiceId, 80, "invoice"),
        method: str(body.method, 40, "method"),
        referenceNo: opt(body.referenceNo, 80),
      };
    case "assessment.create":
      return {
        type,
        schoolId: schoolId(),
        title: str(body.title, 140, "title"),
        subject: str(body.subject, 80, "subject"),
        classLabel: str(body.classLabel, 20, "class"),
        kind: str(body.kind, 40, "kind"),
        maxMarks: num(body.maxMarks, "marks", 1, 500),
      };
    case "score.save":
      return {
        type,
        schoolId: schoolId(),
        assessmentId: str(body.assessmentId, 80, "assessment"),
        learnerId: str(body.learnerId, 80, "student"),
        marks: num(body.marks, "marks", 0, 500),
      };
    case "progress.toggle":
      return {
        type,
        schoolId: schoolId(),
        learnerId: str(body.learnerId, 80, "student"),
        nodeId: str(body.nodeId, 80, "lesson"),
      };
    case "quiz.submit": {
      if (!Array.isArray(body.answers) || body.answers.length > 30) throw new Error("Answers are invalid");
      const answers = body.answers.map((item) => {
        const row = record(item);
        return {
          questionId: str(row.questionId, 80, "question"),
          choice: num(row.choice, "choice", 0, 8),
        };
      });
      return {
        type,
        schoolId: schoolId(),
        learnerId: str(body.learnerId, 80, "student"),
        nodeId: str(body.nodeId, 80, "lesson"),
        answers,
      };
    }
    case "planner.add":
      return {
        type,
        schoolId: schoolId(),
        learnerId: str(body.learnerId, 80, "student"),
        title: str(body.title, 160, "task"),
        dayLabel: str(body.dayLabel, 40, "day"),
      };
    case "planner.toggle":
      return { type, schoolId: schoolId(), taskId: str(body.taskId, 80, "task") };
    case "message.send":
      return {
        type,
        schoolId: schoolId(),
        learnerId: str(body.learnerId, 80, "student"),
        body: str(body.body, 2000, "message"),
      };
    case "learner.admit":
      if (body.consent !== true) throw new Error("Guardian consent is required before a student record is saved");
      return {
        type,
        schoolId: schoolId(),
        name: str(body.name, 80, "student name"),
        classLabel: str(body.classLabel, 20, "class"),
        section: str(body.section, 8, "section"),
        rollNo: str(body.rollNo, 20, "roll number"),
        guardianName: str(body.guardianName, 80, "guardian"),
        guardianPhone: str(body.guardianPhone, 20, "phone"),
        stream: opt(body.stream, 20),
        consent: true,
      };
    case "learner.remove":
      return { type, schoolId: schoolId(), learnerId: str(body.learnerId, 80, "student") };
    case "sample.clear":
      return { type, schoolId: schoolId() };
    case "staff.add":
      return {
        type,
        schoolId: schoolId(),
        name: str(body.name, 80, "name"),
        roleTitle: str(body.roleTitle, 80, "role"),
        subjects: str(body.subjects, 160, "subjects"),
        assignedClasses: str(body.assignedClasses, 80, "classes"),
      };
    case "plan.update":
      return { type, planId: str(body.planId, 40, "plan"), priceInr: num(body.priceInr, "price", 0, 1000000) };
    case "school.register":
      return {
        type,
        name: str(body.name, 140, "school"),
        branchName: str(body.branchName, 80, "branch"),
        district: str(body.district, 80, "district"),
        stateName: str(body.stateName, 80, "state"),
        boardId: str(body.boardId, 20, "board"),
        medium: str(body.medium, 20, "medium"),
        phone: opt(body.phone, 20),
        foundingOptIn: bool(body.foundingOptIn),
      };
    case "library.toggle":
      return {
        type,
        schoolId: schoolId(),
        bookId: opt(body.bookId, 80),
        title: opt(body.title, 160),
        author: opt(body.author, 80),
        copies: body.copies == null || body.copies === "" ? undefined : num(body.copies, "copies", 1, 500),
        learnerId: opt(body.learnerId, 80),
      };
    case "driver.add":
      return { type, schoolId: schoolId(), name: str(body.name, 80, "name"), routeId: str(body.routeId, 80, "route") };
    case "bus.ping": {
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw new Error("Location is invalid");
      if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw new Error("Location is invalid");
      const accuracy = Number(body.accuracyM);
      return {
        type,
        schoolId: schoolId(),
        routeId: str(body.routeId, 80, "route"),
        lat,
        lng,
        accuracyM: Number.isFinite(accuracy) ? Math.max(0, Math.min(5000, Math.round(accuracy))) : 0,
      };
    }
    case "expense.add":
      return {
        type,
        schoolId: schoolId(),
        category: str(body.category, 60, "category"),
        amountRupees: num(body.amountRupees, "amount", 1, 10000000),
        note: str(body.note, 240, "note"),
        spentOn: day(body.spentOn, "date"),
      };
    case "inventory.adjust":
      return {
        type,
        schoolId: schoolId(),
        itemId: opt(body.itemId, 80),
        name: opt(body.name, 80),
        qty: num(body.qty, "quantity", 0, 100000),
        unit: opt(body.unit, 20) || "nos",
      };
    case "leave.request":
      return {
        type,
        schoolId: schoolId(),
        staffId: str(body.staffId, 80, "staff"),
        fromDay: day(body.fromDay, "from"),
        toDay: day(body.toDay, "to"),
        reason: str(body.reason, 400, "reason"),
      };
    case "leave.decide":
      if (body.status !== "approved" && body.status !== "rejected") throw new Error("Leave decision is invalid");
      return { type, schoolId: schoolId(), leaveId: str(body.leaveId, 80, "leave"), status: body.status };
    case "route.add":
      return {
        type,
        schoolId: schoolId(),
        name: str(body.name, 80, "route"),
        stops: str(body.stops, 400, "stops"),
        vehicle: str(body.vehicle, 40, "vehicle"),
      };
    case "hostel.add":
      return {
        type,
        schoolId: schoolId(),
        roomNo: str(body.roomNo, 20, "room"),
        capacity: num(body.capacity, "capacity", 1, 20),
      };
    case "certificate.issue":
      if (body.kind !== "bonafide" && body.kind !== "tc") throw new Error("Certificate type is invalid");
      return { type, schoolId: schoolId(), learnerId: str(body.learnerId, 80, "student"), kind: body.kind };
    case "event.add":
      return {
        type,
        schoolId: schoolId(),
        title: str(body.title, 140, "event"),
        day: day(body.day, "day"),
        place: str(body.place, 120, "place"),
      };
    case "salary.pay":
      return { type, schoolId: schoolId(), slipId: str(body.slipId, 80, "salary") };
    case "salary.add":
      return {
        type,
        schoolId: schoolId(),
        staffId: str(body.staffId, 80, "staff"),
        monthLabel: str(body.monthLabel, 20, "month"),
        amountRupees: num(body.amountRupees, "amount", 1, 1000000),
      };
    case "document.add":
      return { type, schoolId: schoolId(), title: str(body.title, 140, "title"), note: str(body.note, 2000, "note") };
    case "material.add":
      return {
        type,
        schoolId: schoolId(),
        classLabel: str(body.classLabel, 20, "class"),
        subject: str(body.subject, 80, "subject"),
        title: str(body.title, 140, "title"),
        body: str(body.body, 8000, "material"),
      };
    case "timetable.add":
      return {
        type,
        schoolId: schoolId(),
        classLabel: str(body.classLabel, 20, "class"),
        periodNo: num(body.periodNo, "period", 1, 12),
        subject: str(body.subject, 80, "subject"),
        teacherName: str(body.teacherName, 80, "teacher"),
      };
    case "invite.create": {
      if (body.role !== "teacher" && body.role !== "parent" && body.role !== "student") {
        throw new Error("Invite role is invalid");
      }
      const learnerId = typeof body.learnerId === "string" && body.learnerId.trim()
        ? str(body.learnerId, 80, "student")
        : undefined;
      if ((body.role === "parent" || body.role === "student") && !learnerId) {
        throw new Error("Choose the child this invite is for");
      }
      return { type, schoolId: schoolId(), role: body.role, learnerId };
    }
    case "invite.accept":
      return { type, code: str(body.code, 40, "code").toUpperCase() };
    case "notification.read":
      return { type, notificationId: str(body.notificationId, 80, "notification") };
    default:
      throw new Error("Unknown action");
  }
}

export function publicQuestion(row: {
  id: string;
  node_id: string;
  prompt_en: string;
  prompt_hi: string;
  options_json: string;
  hint_en: string;
  hint_hi: string;
}): QuestionPublic {
  const options = JSON.parse(row.options_json) as string[];
  return {
    id: row.id,
    nodeId: row.node_id,
    promptEn: row.prompt_en,
    promptHi: row.prompt_hi,
    options,
    hintEn: row.hint_en,
    hintHi: row.hint_hi,
  };
}
