import { createHmac } from "node:crypto";

function secret(): string {
  return process.env.EDU_BHARAT_KEY_SECRET?.trim() || "edubharat-preview-qr";
}

export function attendanceCode(schoolId: string, learnerId: string): string {
  const body = `${schoolId}.${learnerId}`;
  const sig = createHmac("sha256", secret()).update(body).digest("hex").slice(0, 16);
  return `EB1.${body}.${sig}`;
}

export function readAttendanceCode(code: string): { schoolId: string; learnerId: string } | null {
  const match = code.trim().match(/^EB1\.([0-9a-f-]{8,80})\.([0-9a-f-]{8,80})\.([0-9a-f]{16})$/i);
  if (!match) return null;
  const schoolId = match[1].toLowerCase();
  const learnerId = match[2].toLowerCase();
  const sig = match[3].toLowerCase();
  if (attendanceCode(schoolId, learnerId) !== `EB1.${schoolId}.${learnerId}.${sig}`) return null;
  return { schoolId, learnerId };
}

export function openAiRequest(baseUrl: string, model: string, messages: unknown, maxTokens: number) {
  return {
    url: `${baseUrl.replace(/\/$/, "")}/chat/completions`,
    body: { model, temperature: 0.2, max_tokens: maxTokens, messages },
  };
}
