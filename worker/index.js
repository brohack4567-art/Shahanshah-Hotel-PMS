const MODEL = "gemini-2.5-flash";
const ALLOWED_ORIGINS = new Set([
  "https://brohack4567-art.github.io",
  "https://shanshah-pms.web.app"
]);
const json = (body, status=200, origin="") => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "vary": "Origin"
  }
});
async function verifyFirebaseToken(token, apiKey) {
  const response = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken: token })
  });
  if (!response.ok) return null;
  const result = await response.json();
  return result.users && result.users[0] ? result.users[0] : null;
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
      return new Response(null, { headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-allow-headers": "Authorization, Content-Type",
        "access-control-max-age": "86400",
        "vary": "Origin"
      }});
    }
    if (!ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed." }, 403);
    if (request.method !== "POST") return json({ error: "Use POST." }, 405, origin);
    if (!env.GEMINI_API_KEY || !env.FIREBASE_API_KEY) return json({ error: "AI backend is not configured yet." }, 503, origin);
    const authHeader = request.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error: "Please sign in again." }, 401, origin);
    const user = await verifyFirebaseToken(token, env.FIREBASE_API_KEY);
    if (!user || !user.localId) return json({ error: "Your session could not be verified. Sign in again." }, 401, origin);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400, origin); }
    const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    if (!messages.length || messages.length > 12) return json({ error: "Send a message to begin." }, 400, origin);
    const contents = [];
    for (const item of messages) {
      if (!item || !["user", "model"].includes(item.role) || typeof item.text !== "string") continue;
      const text = item.text.trim();
      if (!text || text.length > 2000) return json({ error: "Each message must be under 2,000 characters." }, 400, origin);
      contents.push({ role: item.role, parts: [{ text }] });
    }
    if (!contents.length || contents[contents.length - 1].role !== "user") return json({ error: "The last message must be from you." }, 400, origin);
    const systemInstruction = {
      parts: [{ text: "You are Shahanshah AI, a helpful assistant inside Shahanshah PMS. Communicate in Hindi, English, or Hinglish according to the user's message; understand both Hindi and English. Be clear and concise. You are currently a read-only conversational assistant: you cannot access or change reservations, guest records, payments, inventory, tables, accounts, or PMS data. Never claim that you performed an action in the PMS. Do not ask for passwords, API keys, payment card details, or sensitive guest information. If asked to perform a PMS action, explain that the user must do it in the PMS interface. Give safe hospitality-management guidance." }]
    };
    const endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + MODEL + ":generateContent?key=" + encodeURIComponent(env.GEMINI_API_KEY);
    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        systemInstruction,
        contents,
        generationConfig: { temperature: 0.6, maxOutputTokens: 700 }
      })
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = upstream.status === 429 ? "Gemini free-tier limit reached. Please wait and try again." :
        upstream.status === 401 || upstream.status === 403 ? "Gemini API key or project configuration needs checking." :
        "Gemini could not respond right now. Please try again.";
      return json({ error: message }, upstream.status === 429 ? 429 : 502, origin);
    }
    const answer = result.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!answer) return json({ error: "Gemini returned an empty response. Try again." }, 502, origin);
    return json({ reply: answer }, 200, origin);
  }
};
