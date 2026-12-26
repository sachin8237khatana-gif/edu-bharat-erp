import { useState } from "react";
import { pushSetup, savePushToken } from "@/lib/edubharat/push-api";
import { toast, tr } from "./words";

type FirebaseApp = { apps: unknown[]; initializeApp: (config: object) => void; messaging: () => { getToken: (options: { vapidKey: string; serviceWorkerRegistration: ServiceWorkerRegistration }) => Promise<string> } };

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Firebase script did not load."));
    document.head.appendChild(script);
  });
}

export function PushToggle() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="min-h-12 rounded-card bg-surface px-3 font-semibold shadow-lift"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void enablePush()
          .then(() => toast.success("Phone alerts are on for this login."))
          .catch((error) => toast.error(error instanceof Error ? error.message : "Could not turn on alerts."))
          .finally(() => setBusy(false));
      }}
    >
      {busy ? tr("Turning on…") : tr("Turn on phone alerts")}
    </button>
  );
}

async function enablePush() {
  if (!("Notification" in window) || !("serviceWorker" in navigator)) throw new Error("This browser cannot show phone alerts.");
  const setup = await pushSetup();
  if (!setup.ready) throw new Error(`These are missing on Vercel: ${setup.missing.join(", ")}. Add them and deploy again.`);
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Allow notifications for this site.");
  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  await loadScript("https://www.gstatic.com/firebasejs/11.6.0/firebase-app-compat.js");
  await loadScript("https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging-compat.js");
  const firebase = (window as unknown as { firebase: FirebaseApp }).firebase;
  if (!firebase.apps.length) firebase.initializeApp(setup.config);
  const token = await firebase.messaging().getToken({ vapidKey: setup.config.vapidKey, serviceWorkerRegistration: registration });
  if (!token) throw new Error("This browser did not return a push token.");
  await savePushToken({ data: { token } });
}
