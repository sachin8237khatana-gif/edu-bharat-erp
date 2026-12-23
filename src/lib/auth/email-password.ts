/**
 * Local email/password sign-in (this app's Better Auth DB — not the broker).
 *
 * On for the published site. Sign-up and sign-in use `authClient.signUp.email`
 * and `authClient.signIn.email` from `@/lib/auth/client`. No verification email
 * is sent; there is no mail provider.
 *
 * Do NOT edit `server.ts` for this — that file is frozen pre-wired config.
 */
export const emailAndPasswordEnabled = true;
