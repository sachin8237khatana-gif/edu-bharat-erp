import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { markPasswordChanged } from "@/lib/edubharat/platform-api";
import { Btn, Field } from "./bits";
import { useBusy, useT } from "./use-load";
import { toast } from "./words";

/** Changes the password of the login that is open. Other phones are signed out. */
export function PasswordForm({ temporary = false }: { temporary?: boolean }) {
  const { t } = useT();
  const [now, setNow] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const { busy, run } = useBusy();
  return (
    <form className="grid gap-2" onSubmit={(event) => {
      event.preventDefault();
      void run(async () => {
        if (next !== again) throw new Error(t("The two new passwords are different.", "दोनों नए पासवर्ड अलग हैं।"));
        const result = await authClient.$fetch("/change-password", { method: "POST", body: { currentPassword: now, newPassword: next, revokeOtherSessions: true } });
        if (result.error) throw new Error(result.error.status === 400 ? t("The present password is wrong.", "अभी का पासवर्ड ग़लत है।") : result.error.message || t("Could not change the password.", "पासवर्ड नहीं बदला।"));
        await markPasswordChanged();
        toast.success(t("Password changed.", "पासवर्ड बदल गया।"));
        window.location.assign("/app");
      });
    }}>
      <Field label={temporary ? t("Temporary password", "अस्थायी पासवर्ड") : t("Present password", "अभी का पासवर्ड")} type="password" required autoComplete="current-password" value={now} onChange={(event) => setNow(event.target.value)} />
      <Field label={t("New password, at least 8 letters", "नया पासवर्ड, कम से कम 8 अक्षर")} type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} />
      <Field label={t("New password again", "नया पासवर्ड दोबारा")} type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={again} onChange={(event) => setAgain(event.target.value)} />
      <Btn type="submit" disabled={busy}>{t("Save password", "पासवर्ड सहेजें")}</Btn>
    </form>
  );
}
