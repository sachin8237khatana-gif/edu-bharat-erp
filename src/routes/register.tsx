import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "@/components/edu/words";
import { Area, Btn, Field } from "@/components/edu/bits";
import { PublicPage, useSay } from "@/components/edu/public";
import { submitSchoolRequest } from "@/lib/edubharat/platform-api";

export const Route = createFileRoute("/register")({
  component: Register,
});

function Register() {
  const say = useSay();
  const { t } = say;
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("logo");
    let logoUrl = "";
    if (file instanceof File && file.size > 0) {
      if (file.size > 120_000) {
        toast.error(t("Use a logo smaller than 120 KB.", "120 KB से छोटा लोगो चुनें।"));
        return;
      }
      logoUrl = await readFile(file);
    }
    setBusy(true);
    try {
      await submitSchoolRequest({
        data: {
          schoolName: String(form.get("schoolName") ?? ""),
          principalName: String(form.get("principalName") ?? ""),
          city: String(form.get("city") ?? ""),
          mobile: String(form.get("mobile") ?? ""),
          email: String(form.get("email") ?? ""),
          message: String(form.get("message") ?? ""),
          logoUrl,
        },
      });
      setSent(true);
      window.scrollTo(0, 0);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the request");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicPage say={say} scene="platform" title={t("Bring your school", "अपना स्कूल जोड़ें")} sub={t("One short form. We call you back.", "एक छोटा फ़ॉर्म। फिर हम फ़ोन करेंगे।")}>
      {sent ? (
        <div className="rounded-card bg-surface p-5 shadow-lift">
          <h2 className="text-2xl text-green">{t("Request received", "अनुरोध मिल गया")}</h2>
          <p className="mt-2 text-lg leading-snug">{t("We will call the number you gave, check the school, and give you its Organization ID and office login.", "हम आपके दिए नंबर पर फ़ोन करेंगे, स्कूल जाँचेंगे, और Organization ID व दफ़्तर का लॉगिन देंगे।")}</p>
          <Link to="/" className="mt-4 inline-flex min-h-12 items-center font-semibold text-blue">{t("Back to the first page", "पहले पेज पर जाएँ")}</Link>
        </div>
      ) : (
        <form className="grid gap-3.5 rounded-card bg-surface p-5 shadow-lift" onSubmit={(event) => void submit(event)}>
          <Field label={t("School name", "स्कूल का नाम")} name="schoolName" required autoComplete="organization" />
          <Field label={t("Principal name", "प्रधानाचार्य का नाम")} name="principalName" required autoComplete="name" />
          <Field label={t("City or village", "शहर या गाँव")} name="city" required autoComplete="address-level2" />
          <Field label={t("Mobile", "मोबाइल")} name="mobile" required inputMode="tel" autoComplete="tel" />
          <Field label={t("Email", "ईमेल")} name="email" type="email" required autoComplete="email" />
          <details className="rounded-xl bg-sunk px-3.5">
            <summary className="flex min-h-12 items-center font-semibold text-blue">{t("Add a logo or a message", "लोगो या संदेश जोड़ें")}</summary>
            <div className="grid gap-3 pb-4">
              <Area label={t("Message", "संदेश")} name="message" />
              <label className="text-[0.95rem]"><span className="font-medium">{t("Logo, under 120 KB", "लोगो, 120 KB से छोटा")}</span><input name="logo" type="file" accept="image/*" className="mt-1 block w-full text-sm" /></label>
            </div>
          </details>
          <Btn type="submit" disabled={busy} className="min-h-14 text-lg">{busy ? t("Sending…", "भेज रहे हैं…") : t("Send request", "अनुरोध भेजें")}</Btn>
          <p className="text-sm text-muted">{t("The school opens in the app only after we approve the request.", "अनुरोध मंज़ूर होने के बाद ही स्कूल ऐप में खुलता है।")}</p>
        </form>
      )}
    </PublicPage>
  );
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read the logo"));
    reader.readAsDataURL(file);
  });
}
