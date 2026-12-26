/** What one look at the session says. `isPending` turns true again on every later check for a person who is signed out. */
export type SessionLook = { hasUser: boolean; isPending: boolean; failed: boolean };

/**
 * A screen may wait for the first answer only. The session is asked again each time a person comes back to the tab;
 * waiting then would take the page away from under them, with everything they had typed.
 */
export function steadySession(look: SessionLook, answeredBefore: boolean) {
  const isPending = look.isPending && !answeredBefore;
  return { isPending, unsure: !isPending && !look.hasUser && look.failed };
}
