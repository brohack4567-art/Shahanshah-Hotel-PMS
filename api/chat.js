const ALLOWED_ORIGINS = new Set([
  "https://shahanshah-hotel-pms.vercel.app",
  "https://brohack4567-art.github.io",
  "https://shanshah-pms.web.app"
]);
const FIREBASE_API_KEY = String(process.env.FIREBASE_API_KEY || "").trim();
const GEMINI_MODEL = "gemini-3.5-flash-lite";

function send(res, status, body, origin) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.end(status === 204 ? "" : JSON.stringify(body));
}

async function verifyFirebaseToken(token) {
  if (!FIREBASE_API_KEY) throw new Error("FIREBASE_API_KEY is not configured in Vercel.");
  const response = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(FIREBASE_API_KEY),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(12000)
    }
  );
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

  if (!FIREBASE_API_KEY) return send(res, 503, { error: "Firebase verification key is missing from Vercel. Add FIREBASE_API_KEY in Production and redeploy.", code: "MISSING_FIREBASE_API_KEY" }, origin);

  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return send(res, 503, {
    error: "Gemini API key is missing from this Vercel deployment. Check GEMINI_API_KEY in Production and redeploy.",
    code: "MISSING_GEMINI_API_KEY"
  }, origin);

  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return send(res, 401, { error: "Please sign in again.", code: "AUTH_REQUIRED" }, origin);

  try {
    const user = await verifyFirebaseToken(token);
    if (!user || !user.localId) {
      return send(res, 401, { error: "Your session could not be verified. Sign in again.", code: "INVALID_SESSION" }, origin);
    }

    let body = req.body || {};
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch { body = {}; }
    }
    const incoming = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const contents = [];
    for (const item of incoming) {
      if (!item || !["user", "model"].includes(item.role) || typeof item.text !== "string") continue;
      const messageText = item.text.trim();
      if (!messageText) continue;
      if (messageText.length > 2000) {
        return send(res, 400, { error: "Each message must be under 2,000 characters.", code: "MESSAGE_TOO_LONG" }, origin);
      }
      contents.push({ role: item.role, parts: [{ text: messageText }] });
    }
    if (!contents.length || contents[contents.length - 1].role !== "user") {
      return send(res, 400, { error: "The last message must be from you.", code: "INVALID_CHAT_HISTORY" }, origin);
    }

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + GEMINI_MODEL + ":generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are Shahanshah AI, a helpful assistant inside Shahanshah PMS. Reply in Hindi, English, or Hinglish according to the user's language. Be clear and concise. You are currently a read-only conversational assistant: you cannot access or change reservations, guest records, payments, inventory, tables, accounts, or PMS data. Never claim that you performed a PMS action. Do not ask for passwords, API keys, payment card details, or sensitive guest information. For PMS changes, guide the user to the relevant PMS screen."
            }]
          },
          contents,
          generationConfig: { maxOutputTokens: 700 }
        }),
        signal: AbortSignal.timeout(45000)
      }
    );

    const raw = await response.text();
    let result = {};
    try { result = raw ? JSON.parse(raw) : {}; } catch { result = {}; }

    if (!response.ok) {
      const providerMessage = result?.error?.message || "";
      let message = "Gemini couldn't complete the request. Please try again.";
      if (response.status === 400) message = providerMessage || "Gemini rejected the request. Please shorten your message and try again.";
      else if (response.status === 401 || response.status === 403) message = "Gemini rejected this API key. Check that the key is valid and Gemini API access is enabled.";
      else if (response.status === 404) message = "The selected Gemini model is unavailable for this API key. Check model access in Google AI Studio.";
      else if (response.status === 429) message = "Gemini free-tier limit reached. Please wait a little and try again.";
      else if (response.status >= 500) message = "Gemini is temporarily busy. Please try again shortly.";
      return send(res, response.status === 429 ? 429 : 502, {
        error: message,
        code: "GEMINI_PROVIDER_ERROR",
        providerStatus: response.status
      }, origin);
    }

    const reply = (result?.candidates?.[0]?.content?.parts || [])
      .map(part => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();
    if (!reply) {
      const finishReason = result?.candidates?.[0]?.finishReason;
      return send(res, 502, {
        error: finishReason ? "Gemini couldn't produce a text reply (" + finishReason + "). Please try again." : "Gemini returned an empty response. Please try again.",
        code: "EMPTY_GEMINI_RESPONSE"
      }, origin);
    }
    return send(res, 200, { reply }, origin);
  } catch (error) {
    if (error && error.name === "TimeoutError") {
      return send(res, 504, { error: "The AI request took too long. Please try again.", code: "GEMINI_TIMEOUT" }, origin);
    }
    console.error("Shahanshah AI request failed:", error && error.message ? error.message : "Unknown error");
    return send(res, 502, { error: "Shahanshah AI is temporarily unavailable. Please try again.", code: "AI_BACKEND_ERROR" }, origin);
  }
};
