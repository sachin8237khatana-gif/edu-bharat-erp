import { createHash, randomInt } from "node:crypto";

export function randomOrgCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function teacherLoginId(): string {
  return `T${String(randomInt(0, 10_000)).padStart(4, "0")}`;
}

export function driverLoginId(): string {
  return `D${String(randomInt(0, 10_000)).padStart(4, "0")}`;
}

export function slugify(name: string, id: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  const tail = id.replace(/-/g, "").slice(0, 4);
  return `${base || "campus"}-${tail}`;
}

export function digits(value: string, max: number): string {
  return value.replace(/\D/g, "").slice(0, max);
}

/** OTP is stored only as a hash. The plain code is never written to the database. */
export function hashOtp(schoolId: string, phone: string, otp: string): string {
  const pepper = process.env.EDU_BHARAT_KEY_SECRET?.trim() || "edubharat-otp-preview";
  return createHash("sha256").update(`${pepper}:${schoolId}:${phone}:${otp}`).digest("hex");
}
