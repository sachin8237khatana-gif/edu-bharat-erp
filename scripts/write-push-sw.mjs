import { writeFileSync } from "node:fs";

function projectFromAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim() || "";
  if (!raw) return "";
  try {
    let parsed = JSON.parse(raw);
    if (typeof parsed === "string") parsed = JSON.parse(parsed);
    return parsed && typeof parsed.project_id === "string" ? parsed.project_id : "";
  } catch {
    return "";
  }
}

const projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || projectFromAccount();
const config = {
  apiKey: process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || "",
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || process.env.VITE_FIREBASE_AUTH_DOMAIN || (projectId ? `${projectId}.firebaseapp.com` : ""),
  projectId,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.FIREBASE_APP_ID || process.env.VITE_FIREBASE_APP_ID || "",
};

const body = config.apiKey && config.projectId && config.messagingSenderId && config.appId
  ? `importScripts("https://www.gstatic.com/firebasejs/11.6.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/11.6.0/firebase-messaging-compat.js");
firebase.initializeApp(${JSON.stringify(config)});
firebase.messaging();
`
  : `self.addEventListener("push", (event) => {
  let title = "Edu Bharat";
  let body = "";
  try {
    const data = event.data ? event.data.json() : {};
    title = data.notification?.title || data.title || title;
    body = data.notification?.body || data.body || "";
  } catch { /* keep the default title */ }
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icon-180.png" }));
});
`;

writeFileSync(new URL("../public/firebase-messaging-sw.js", import.meta.url), body);
console.log(config.apiKey ? "Wrote Firebase messaging worker." : "Wrote a push worker. Firebase web keys are not set.");
