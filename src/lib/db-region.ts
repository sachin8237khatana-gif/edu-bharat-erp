/** Neon's place for a database, and the Vercel place in the same city or the nearest one. */
const NEAR: Record<string, [vercel: string, city: string]> = {
  "us-east-1": ["iad1", "Washington"],
  "us-east-2": ["cle1", "Cleveland"],
  "us-west-2": ["pdx1", "Portland"],
  "eu-central-1": ["fra1", "Frankfurt"],
  "eu-west-2": ["lhr1", "London"],
  "ap-southeast-1": ["sin1", "Singapore"],
  "ap-southeast-2": ["syd1", "Sydney"],
  "ap-south-1": ["bom1", "Mumbai"],
  "sa-east-1": ["gru1", "São Paulo"],
  eastus2: ["iad1", "Washington"],
  gwc: ["fra1", "Frankfurt"],
};

const cities = new Map(Object.values(NEAR));

/** Read from the host name alone, such as ep-x-pooler.ap-southeast-1.aws.neon.tech. Unknown hosts give null. */
export function databasePlace(url: string | undefined): { vercel: string; city: string } | null {
  try {
    const host = new URL(url ?? "").hostname;
    if (!host.endsWith(".neon.tech")) return null;
    const found = host.split(".").map((part) => NEAR[part]).find(Boolean);
    return found ? { vercel: found[0], city: found[1] } : null;
  } catch {
    return null;
  }
}

export const vercelCity = (region: string) => cities.get(region) ?? region;
