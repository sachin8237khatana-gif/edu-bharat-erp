/** Accepts 482931, EB-482931, or eb482931. Returns six digits, or "". */
export function parseOrgCode(value: string): string {
  const stripped = value.trim().toUpperCase().replace(/^EB-?/, "");
  const digits = stripped.replace(/\D/g, "").slice(0, 6);
  return digits.length === 6 ? digits : "";
}

export function formatOrgCode(code: string): string {
  const digits = code.replace(/\D/g, "").slice(0, 6);
  if (digits.length !== 6) return "";
  return `EB-${digits}`;
}
