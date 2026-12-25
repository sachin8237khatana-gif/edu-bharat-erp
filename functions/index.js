const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");

const pushSecret = defineSecret("PUSH_FUNCTION_SECRET");

if (!admin.apps.length) admin.initializeApp();

/** Vercel calls this. The browser never should. The secret header is the lock. */
exports.sendPush = onRequest({ region: "asia-south1", secrets: [pushSecret], invoker: "public" }, async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).send("POST only");
    return;
  }
  const expected = pushSecret.value();
  if (!expected || req.get("x-push-secret") !== expected) {
    res.status(401).send("Unauthorized");
    return;
  }
  const title = String(req.body?.title || "Edu Bharat").slice(0, 80);
  const body = String(req.body?.body || "").slice(0, 160);
  const tokens = Array.isArray(req.body?.tokens)
    ? req.body.tokens.filter((token) => typeof token === "string" && token.length >= 20 && token.length <= 4096).slice(0, 80)
    : [];
  if (!tokens.length) {
    res.status(200).json({ sent: 0, dead: [] });
    return;
  }
  const result = await admin.messaging().sendEachForMulticast({ tokens, notification: { title, body } });
  const dead = [];
  result.responses.forEach((item, index) => {
    const code = item.error?.code || "";
    if (code.includes("registration-token-not-registered") || code.includes("invalid-registration-token")) dead.push(tokens[index]);
  });
  res.status(200).json({ sent: result.successCount, dead });
});
