/** What each place accepts, and the plain helpers the page and the server share. */

export const POST_KINDS = ["facebook", "instagram", "telegram"] as const;
export type PostKind = (typeof POST_KINDS)[number];
/** Places with no free way to post from another app. The school's address is kept and shown, and the phone's own share opens them. */
export const LINK_KINDS = ["youtube", "whatsapp", "x", "linkedin"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export const PLACE: Record<PostKind | LinkKind, string> = { facebook: "Facebook", instagram: "Instagram", telegram: "Telegram", youtube: "YouTube", whatsapp: "WhatsApp channel", x: "X", linkedin: "LinkedIn" };

const LIMIT: Record<PostKind, number> = { facebook: 10_000, instagram: 2_200, telegram: 4_096 };

/** Why this post cannot go to this place, or an empty string. */
export function cannotSend(kind: PostKind, body: string, hasImage: boolean): string {
  if (kind === "instagram" && !hasImage) return "Instagram needs a photo.";
  if (!body.trim() && !hasImage) return "Write something or add a photo.";
  const limit = kind === "telegram" && hasImage ? 1_024 : LIMIT[kind];
  if ([...body].length > limit) return kind === "telegram" && hasImage ? "Telegram takes 1024 letters with a photo." : kind === "instagram" ? "Instagram takes 2200 letters." : "This text is too long.";
  if (kind === "instagram" && (body.match(/#[^\s#]+/g) ?? []).length > 30) return "Instagram takes 30 hashtags.";
  return "";
}

const HOSTS: Record<LinkKind, RegExp> = {
  youtube: /^(www\.|m\.)?youtube\.com$/, whatsapp: /^(www\.)?whatsapp\.com$|^wa\.me$/, x: /^(www\.|mobile\.)?(x|twitter)\.com$/, linkedin: /^([a-z]{2,3}\.)?linkedin\.com$/,
};
/** Only a real https address on that very site is kept, so the school page never carries a stranger's link. */
export function profileLink(kind: LinkKind, value: string): string {
  const typed = value.trim();
  if (!typed) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`);
    if (!HOSTS[kind].test(url.hostname.toLowerCase()) || url.pathname.length < 2) return "";
    return `https://${url.hostname.toLowerCase()}${url.pathname}`.slice(0, 200);
  } catch { return ""; }
}

/** "t.me/myschool", "@myschool" and "myschool" are one channel. */
export function channelName(value: string): string {
  const name = value.trim().replace(/^(https?:\/\/)?(www\.)?t\.me\/(s\/)?/i, "").replace(/^@/, "").replace(/[/?].*$/, "");
  return /^[a-z][a-z0-9_]{3,31}$/i.test(name) ? `@${name}` : "";
}
