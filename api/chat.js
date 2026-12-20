const ALLOWED_ORIGINS = new Set([
  "https://shahanshah-hotel-pms.vercel.app",
  "https://brohack4567-art.github.io",
  "https://shanshah-pms.web.app"
]);
const FIREBASE_API_KEY = "AIzaSyBExiYEbGBH-FPSPhHe9ZSp2TVN8EHbIrU";

function send(res, status, body, origin) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.end(JSON.stringify(body));
}

async function verifyFirebaseToken(token) {
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(FIREBASE_API_KEY), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken: token })
  });
  if (!response.ok) return null;
  const data = await response.json();
  return data.users && data.users[0] ? data.users[0] : null;
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (req.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return send(res, 403, { error: "Origin not allowed." }, "");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Max-Age", "86400");
    return send(res, 204, {}, origin);
  }
  if (!ALLOWED_ORIGINS.has(origin)) return send(res, 403, { error: "Origin not allowed." }, "");
  if (req.method !== "POST") return send(res, 405, { error: "Use POST." }, origin);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return send(res, 503, { error: "Gemini API key is not configured in Vercel." }, origin);

  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return send(res, 401, { error: "Please sign in again." }, origin);
  const user = await verifyFirebaseToken(token);
  if (!user || !user.localId) return send(res, 401, { error: "Your session could not be verified. Sign in again." }, origin);

  const body = req.body || {};
  const incoming = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const contents = [];
  for (const item of incoming) {
    if (!item || !["user", "model"].includes(item.role) || typeof item.text !== "string") continue;
    const text = item.text.trim();
    if (!text || text.length > 2000) return send(res, 400, { error: "Each message must be under 2,000 characters." }, origin);
    contents.push({ role: item.role === "model" ? "model" : "user", parts: [{ text }] });
  }
  if (!contents.length || contents[contents.length - 1].role !== "user") {
    return send(res, 400, { error: "The last message must be from you." }, origin);
  }

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(apiKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "You are Shahanshah AI, a helpful assistant inside Shahanshah PMS. Reply in Hindi, English, or Hinglish according to the user's language. Be clear and concise. You are currently a read-only conversational assistant: you cannot access or change reservations, guest records, payments, inventory, tables, accounts, or PMS data. Never claim that you performed a PMS action. Do not ask for passwords, API keys, payment card details, or sensitive guest information. For PMS changes, guide the user to the relevant PMS screen." }] },
        contents,
        generationConfig: { temperature: 0.6, maxOutputTokens: 700 }
      })
    });
    const result = await response.json();
    if (!response.ok) {
      const message = result?.error?.message || "Gemini request failed.";
      return send(res, response.status === 429 ? 429 : 502, { error: message }, origin);
    }
    const reply = (result?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
    if (!reply) return send(res, 502, { error: "Gemini returned an empty response. Please try again." }, origin);
    return send(res, 200, { reply }, origin);
  } catch (error) {
    return send(res, 502, { error: "Gemini is temporarily unavailable. Please try again." }, origin);
  }
};
