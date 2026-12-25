import { useQuery } from "@tanstack/react-query";
import { coverPhoto } from "@/lib/edubharat/power-api";

/** The school's own front photo. The app's classroom photo stands in until it arrives, or if there is none. */
export function useCover(schoolId: string | undefined): string {
  const { data } = useQuery({ queryKey: ["cover", schoolId], queryFn: () => coverPhoto({ data: { schoolId: schoolId! } }), enabled: Boolean(schoolId), staleTime: 600_000, retry: false });
  return data?.image || "/photos/classroom.webp";
}
