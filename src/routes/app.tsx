import { createFileRoute } from "@tanstack/react-router";
import { CampusGate } from "@/components/edu/provider";
import { Shell } from "@/components/edu/shell";

type AppSearch = { section?: string; node?: string; module?: string };

export const Route = createFileRoute("/app")({
  validateSearch: (search: Record<string, unknown>): AppSearch => ({
    section: typeof search.section === "string" ? search.section : undefined,
    node: typeof search.node === "string" ? search.node : undefined,
    module: typeof search.module === "string" ? search.module : undefined,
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
