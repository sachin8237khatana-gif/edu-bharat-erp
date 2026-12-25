export type Role = "student" | "parent" | "teacher" | "school" | "platform" | "driver";
export type Lang = "en" | "hi";
export type Stage = "early" | "primary" | "middle" | "secondary" | "senior";

export type Plan = {
  id: string;
  name: string;
  priceInr: number;
  minStudents: number;
  maxStudents: number | null;
  blurb: string;
};

export type Board = { id: string; name: string; stateName: string };

export type School = {
  id: string;
  name: string;
  branchName: string;
  district: string;
  stateName: string;
  boardId: string;
  medium: string;
  academicYear: string;
  planId: string;
  status: string;
  studentCap: number;
  founding: boolean;
  sample: boolean;
  sampleAck: boolean;
  phone: string;
  hostelEnabled: boolean;
  trialEndsOn: string | null;
  ownerUserId: string;
  upiId: string;
  upiName: string;
  orgCode: string;
  slug: string;
  appDisplayName: string;
  primaryColor: string;
};

export type Learner = {
  id: string;
  schoolId: string;
  name: string;
  classLabel: string;
  section: string;
  rollNo: string;
  guardianName: string;
  guardianPhone: string;
  guardianUserId: string | null;
  linkedUserId: string | null;
  boardId: string;
  stream: string | null;
  consentOn: string;
  sample: boolean;
  dob: string;
  gender: string;
  address: string;
  motherName: string;
  previousSchool: string;
};

export type Staff = {
  id: string;
  schoolId: string;
  name: string;
  roleTitle: string;
  subjects: string;
  assignedClasses: string;
  loginId: string;
};

export type Attendance = {
  id: string;
  schoolId: string;
  learnerId: string;
  day: string;
  status: "present" | "absent" | "late";
};

export type Homework = {
  id: string;
  schoolId: string;
  title: string;
  subject: string;
  classLabel: string;
  dueOn: string;
  instructions: string;
};

export type Submission = {
  id: string;
  homeworkId: string;
  learnerId: string;
  schoolId: string;
  note: string;
  attachmentName: string | null;
  attachmentData: string | null;
  status: string;
  feedback: string | null;
};

export type Invoice = {
  id: string;
  schoolId: string;
  learnerId: string;
  title: string;
  amountPaise: number;
  status: string;
  method: string | null;
  referenceNo: string | null;
  receiptNo: string | null;
  paidOn: string | null;
  dueOn: string | null;
};

export type Notice = {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  audience: string;
  urgent: boolean;
  createdAt: string;
};

export type Assessment = {
  id: string;
  schoolId: string;
  title: string;
  subject: string;
  classLabel: string;
  kind: string;
  maxMarks: number;
};

export type Score = {
  id: string;
  assessmentId: string;
  learnerId: string;
  schoolId: string;
  marks: number;
};

export type Node = {
  id: string;
  boardId: string;
  stage: string;
  classLabel: string;
  stream: string | null;
  subject: string;
  chapterNo: number;
  chapterTitle: string;
  summaryEn: string;
  summaryHi: string;
  bodyEn: string;
  bodyHi: string;
};

export type QuestionPublic = {
  id: string;
  nodeId: string;
  promptEn: string;
  promptHi: string;
  options: string[];
  hintEn: string;
  hintHi: string;
};

export type Scholarship = {
  id: string;
  title: string;
  forClasses: string;
  eligibility: string;
  timingNote: string;
  officialUrl: string;
};

export type CareerNote = {
  id: string;
  stage: string;
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
};

export type Slot = {
  id: string;
  schoolId: string;
  classLabel: string;
  periodNo: number;
  subject: string;
  teacherName: string;
  /** 1 is Monday, 6 is Saturday, 0 is every day. */
  weekday: number;
  startsAt: string;
  endsAt: string;
};

export type Book = {
  id: string;
  schoolId: string;
  title: string;
  author: string;
  copies: number;
  issuedTo: string | null;
};

export type BusLive = {
  routeId: string;
  schoolId: string;
  name: string;
  vehicle: string;
  stops: string;
  lat: number | null;
  lng: number | null;
  recordedAt: string | null;
};

export type RouteStop = {
  id: string;
  schoolId: string;
  name: string;
  stops: string;
  vehicle: string;
};

export type Room = {
  id: string;
  schoolId: string;
  roomNo: string;
  capacity: number;
  occupied: number;
};

export type Item = {
  id: string;
  schoolId: string;
  name: string;
  qty: number;
  unit: string;
  reorderAt: number;
};

export type Expense = {
  id: string;
  schoolId: string;
  category: string;
  amountPaise: number;
  note: string;
  spentOn: string;
};

export type Leave = {
  id: string;
  schoolId: string;
  staffId: string;
  fromDay: string;
  toDay: string;
  reason: string;
  status: string;
};

export type Salary = {
  id: string;
  schoolId: string;
  staffId: string;
  monthLabel: string;
  amountPaise: number;
  status: string;
};

export type Certificate = {
  id: string;
  schoolId: string;
  learnerId: string;
  kind: string;
  body: string;
  issuedOn: string;
};

export type SchoolEvent = {
  id: string;
  schoolId: string;
  title: string;
  day: string;
  place: string;
};

export type InstituteEvent = {
  id: string;
  schoolId: string;
  entityType: string;
  entityId: string;
  learnerId: string | null;
  classLabel: string | null;
  audience: "family" | "staff" | "office";
  summary: string;
  createdAt: string;
};

export type Doc = {
  id: string;
  schoolId: string;
  title: string;
  note: string;
};

export type Material = {
  id: string;
  schoolId: string;
  classLabel: string;
  subject: string;
  title: string;
  body: string;
};

export type Message = {
  id: string;
  schoolId: string;
  fromRole: string;
  learnerId: string | null;
  body: string;
  createdAt: string;
};

export type Note = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export type Audit = {
  id: string;
  schoolId: string | null;
  action: string;
  detail: string;
  createdAt: string;
};

export type AiTurn = {
  id: string;
  learnerId: string | null;
  role: string;
  content: string;
};

export type PlannerTask = {
  id: string;
  learnerId: string;
  title: string;
  dayLabel: string;
  done: boolean;
};

export type Progress = { learnerId: string; nodeId: string };
export type QuizScore = { learnerId: string; nodeId: string; score: number; total: number };

export type DirectoryRow = {
  id: string;
  name: string;
  district: string;
  stateName: string;
  planId: string;
  status: string;
  founding: boolean;
  students: number;
};

export type Profile = {
  displayName: string;
  email: string;
  language: Lang;
  theme: "light" | "dark";
  activeRole: Role;
  activeSchoolId: string | null;
  activeLearnerId: string | null;
  isPlatformAdmin: boolean;
  notifyHomework: boolean;
  notifyAttendance: boolean;
  notifyFees: boolean;
  notifyExams: boolean;
  lowData: boolean;
  mustChangePassword: boolean;
};

export type Workspace = {
  profile: Profile;
  roles: Role[];
  schools: School[];
  learners: Learner[];
  staff: Staff[];
  attendance: Attendance[];
  homework: Homework[];
  submissions: Submission[];
  invoices: Invoice[];
  notices: Notice[];
  assessments: Assessment[];
  scores: Score[];
  nodes: Node[];
  questions: QuestionPublic[];
  scholarships: Scholarship[];
  careers: CareerNote[];
  plans: Plan[];
  boards: Board[];
  slots: Slot[];
  books: Book[];
  routes: RouteStop[];
  buses: BusLive[];
  rooms: Room[];
  items: Item[];
  expenses: Expense[];
  leaves: Leave[];
  salaries: Salary[];
  certificates: Certificate[];
  events: SchoolEvent[];
  activity: InstituteEvent[];
  openScans: number | null;
  documents: Doc[];
  materials: Material[];
  messages: Message[];
  notifications: Note[];
  audits: Audit[];
  aiTurns: AiTurn[];
  planner: PlannerTask[];
  progress: Progress[];
  quizzes: QuizScore[];
  aiUsedToday: number;
  aiDailyCap: number;
  /** Features Edu Bharat has switched off for the open school. */
  offFeatures: string[];
  foundingSlotsLeft: number;
  dbSource: string;
  today: string;
  directory: DirectoryRow[] | null;
  platformCounts: { schools: number; learners: number; staff: number; founding: number; aiCalls: number } | null;
};

export type QuizReview = {
  id: string;
  correct: boolean;
  choice: number;
  answerIndex: number;
  explanationEn: string;
  explanationHi: string;
};

export type PerformResult = {
  ok: true;
  review?: QuizReview[];
  score?: number;
  total?: number;
  certificate?: string;
  inviteCode?: string;
  teacherCode?: string;
  driverCode?: string;
  tempPassword?: string;
  call?: "sent" | "failed" | "no_phone" | "not_configured" | "skipped" | "pending" | "off" | "paused" | "school_off";
  sms?: "sent" | "failed" | "no_phone" | "not_configured" | "skipped" | "pending" | "off" | "paused" | "school_off";
};

export type Action =
  | { type: "profile"; language?: Lang; theme?: "light" | "dark"; activeRole?: Role; activeSchoolId?: string; activeLearnerId?: string; displayName?: string; notifyHomework?: boolean; notifyAttendance?: boolean; notifyFees?: boolean; notifyExams?: boolean; lowData?: boolean; sampleAck?: boolean; schoolId?: string }
  | { type: "attendance"; schoolId: string; learnerId: string; day: string; status: "present" | "absent" | "late" }
  | { type: "homework.create"; schoolId: string; title: string; subject: string; classLabel: string; dueOn: string; instructions: string }
  | { type: "homework.submit"; schoolId: string; homeworkId: string; learnerId: string; note: string; attachmentName?: string; attachmentData?: string }
  | { type: "homework.review"; schoolId: string; submissionId: string; feedback: string; status: "returned" | "accepted" }
  | { type: "notice.create"; schoolId: string; title: string; body: string; audience: string; urgent: boolean }
  | { type: "fee.create"; schoolId: string; learnerId: string; title: string; amountRupees: number }
  | { type: "fee.pay"; schoolId: string; invoiceId: string; method: string; referenceNo: string }
  | { type: "assessment.create"; schoolId: string; title: string; subject: string; classLabel: string; kind: string; maxMarks: number }
  | { type: "score.save"; schoolId: string; assessmentId: string; learnerId: string; marks: number }
  | { type: "progress.toggle"; schoolId: string; learnerId: string; nodeId: string }
  | { type: "quiz.submit"; schoolId: string; learnerId: string; nodeId: string; answers: { questionId: string; choice: number }[] }
  | { type: "planner.add"; schoolId: string; learnerId: string; title: string; dayLabel: string }
  | { type: "planner.toggle"; schoolId: string; taskId: string }
  | { type: "message.send"; schoolId: string; learnerId: string; body: string }
  | { type: "learner.admit"; schoolId: string; name: string; classLabel: string; section: string; rollNo: string; guardianName: string; guardianPhone: string; stream: string; consent: boolean }
  | { type: "learner.remove"; schoolId: string; learnerId: string }
  | { type: "sample.clear"; schoolId: string }
  | { type: "staff.add"; schoolId: string; name: string; roleTitle: string; subjects: string; assignedClasses: string }
  | { type: "plan.update"; planId: string; priceInr: number }
  | { type: "school.register"; name: string; branchName: string; district: string; stateName: string; boardId: string; medium: string; phone: string; foundingOptIn: boolean }
  | { type: "library.toggle"; schoolId: string; bookId?: string; title?: string; author?: string; copies?: number; learnerId?: string }
  | { type: "driver.add"; schoolId: string; name: string; routeId: string }
  | { type: "bus.ping"; schoolId: string; routeId: string; lat: number; lng: number; accuracyM: number }
  | { type: "expense.add"; schoolId: string; category: string; amountRupees: number; note: string; spentOn: string }
  | { type: "inventory.adjust"; schoolId: string; itemId?: string; name?: string; qty: number; unit?: string }
  | { type: "leave.request"; schoolId: string; staffId: string; fromDay: string; toDay: string; reason: string }
  | { type: "leave.decide"; schoolId: string; leaveId: string; status: "approved" | "rejected" }
  | { type: "route.add"; schoolId: string; name: string; stops: string; vehicle: string }
  | { type: "hostel.add"; schoolId: string; roomNo: string; capacity: number }
  | { type: "certificate.issue"; schoolId: string; learnerId: string; kind: "bonafide" | "tc" }
  | { type: "event.add"; schoolId: string; title: string; day: string; place: string }
  | { type: "salary.pay"; schoolId: string; slipId: string }
  | { type: "salary.add"; schoolId: string; staffId: string; monthLabel: string; amountRupees: number }
  | { type: "document.add"; schoolId: string; title: string; note: string }
  | { type: "material.add"; schoolId: string; classLabel: string; subject: string; title: string; body: string }
  | { type: "timetable.add"; schoolId: string; classLabel: string; periodNo: number; subject: string; teacherName: string }
  | { type: "invite.create"; schoolId: string; role: "teacher" | "parent" | "student"; learnerId?: string }
  | { type: "invite.accept"; code: string }
  | { type: "notification.read"; notificationId: string };
