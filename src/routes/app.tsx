import { createFileRoute } from "@tanstack/react-router";
import { CampusGate } from "@/components/edu/provider";
import { Shell } from "@/components/edu/shell";

type AppSearch = { section?: string; node?: string; module?: string; book?: string; chapter?: string; social?: string };

export const Route = createFileRoute("/app")({
  validateSearch: (search: Record<string, unknown>): AppSearch => ({
    section: typeof search.section === "string" ? search.section : undefined,
    node: typeof search.node === "string" ? search.node : undefined,
    module: typeof search.module === "string" ? search.module : undefined,
    book: typeof search.book === "string" ? search.book : undefined,
    chapter: typeof search.chapter === "string" ? search.chapter : undefined,
    social: typeof search.social === "string" ? search.social.slice(0, 64) : undefined,
  }),
  component: AppPage,
});

function AppPage() {
  const { section } = Route.useSearch();
  return (
    <CampusGate>
      <Shell section={section ?? ""} />
    </CampusGate>
  );
}
