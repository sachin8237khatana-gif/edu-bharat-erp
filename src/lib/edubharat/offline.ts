/** The browsers' own words for "the network did not answer". Anything else is an answer from the server. */
export const offline = (error: unknown) => /failed to fetch|network|load failed/i.test(error instanceof Error ? error.message : "");

/** What to tell the person about an error. */
export function reasonOf(error: unknown): string {
  if (offline(error)) return "The network did not answer. Check it and try again.";
  return error instanceof Error && error.message ? error.message : "That did not work. Check the network and try again.";
}
