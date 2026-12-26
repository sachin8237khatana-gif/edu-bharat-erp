import { useQuery } from "@tanstack/react-query";
import { coverPhoto } from "@/lib/edubharat/power-api";

/** The school's own front photo, or nothing. A desk shows its drawing until one arrives. */
export function useCover(schoolId: string | undefined): string | undefined {
  const { data } = useQuery({ queryKey: ["cover", schoolId], queryFn: () => coverPhoto({ data: { schoolId: schoolId! } }), enabled: Boolean(schoolId), staleTime: 600_000, retry: false });
  return data?.image || undefined;
}
