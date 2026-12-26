const LOOK: Record<string, [string, string]> = { facebook: ["F", "#1b5fc4"], instagram: ["I", "#b0307c"], telegram: ["T", "#1f7ba6"], youtube: ["Y", "#c0273a"], whatsapp: ["W", "#14805a"], x: ["X", "#17224d"], linkedin: ["L", "#2f5d9e"] };
export function PlaceTile({ kind, className = "h-10 w-10" }: { kind: string; className?: string }) {
  const [letter, hue] = LOOK[kind] ?? ["•", "#4a55c8"];
  return <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl text-lg font-bold text-white ${className}`} style={{ background: hue }}>{letter}</span>;
}
