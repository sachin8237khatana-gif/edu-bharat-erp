import type { LucideIcon } from "lucide-react";
import { IconTile } from "./bits";
import { hueOf } from "./nav";
import { useCampus } from "./provider";

/** Shortcuts drawn like a phone's own app icons: one colour, one picture and one or two words each. */
export function Tiles({ items }: { items: { id: string; label: string; icon: LucideIcon; note?: string }[] }) {
  const { setSection } = useCampus();
  return (
    <div className="my-3 grid grid-cols-4 gap-x-1 gap-y-3 rounded-card bg-surface px-2 py-4 shadow-lift lg:grid-cols-8">
      {items.map(({ id, label, icon, note }) => (
        <button key={id} type="button" onClick={() => setSection(id)} className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl text-center transition active:scale-[0.94]">
          <IconTile icon={icon} hue={hueOf(id)} className="h-14 w-14 rounded-[1.1rem]" />
          <span className="text-[0.85rem] leading-[1.2] font-medium break-words">{label}{note ? <span className="block text-muted">{note}</span> : null}</span>
        </button>
      ))}
    </div>
  );
}
