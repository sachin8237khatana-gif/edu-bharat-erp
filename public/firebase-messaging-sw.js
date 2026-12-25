self.addEventListener("push", (event) => {
  let title = "Edu Bharat";
  let body = "";
  try {
    const data = event.data ? event.data.json() : {};
    title = data.notification?.title || data.title || title;
    body = data.notification?.body || data.body || "";
  } catch { /* keep the default title */ }
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icon-180.png" }));
});
