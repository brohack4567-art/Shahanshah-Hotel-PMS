const MODEL = "@cf/zai-org/glm-4.7-flash";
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
    if (!env.AI || !env.FIREBASE_API_KEY) return json({ error: "Cloudflare Workers AI binding or Firebase configuration is missing." }, 503, origin);
    const authHeader = request.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error: "Please sign in again." }, 401, origin);
    const user = await verifyFirebaseToken(token, env.FIREBASE_API_KEY);
    if (!user || !user.localId) return json({ error: "Your session could not be verified. Sign in again." }, 401, origin);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400, origin); }
    const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    if (!messages.length) return json({ error: "Send a message to begin." }, 400, origin);
    const chatMessages = [];
    for (const item of messages) {
      if (!item || !["user", "model"].includes(item.role) || typeof item.text !== "string") continue;
      const text = item.text.trim();
      if (!text || text.length > 2000) return json({ error: "Each message must be under 2,000 characters." }, 400, origin);
      chatMessages.push({ role: item.role === "model" ? "assistant" : "user", content: text });
    }
    if (!chatMessages.length || chatMessages[chatMessages.length - 1].role !== "user") return json({ error: "The last message must be from you." }, 400, origin);
    const systemMessage = {
      role: "system",
      content: "You are Shahanshah AI, a helpful assistant inside Shahanshah PMS. Communicate in Hindi, English, or Hinglish according to the user's message; understand multilingual requests. Be clear and concise. You are currently a read-only conversational assistant: you cannot access or change reservations, guest records, payments, inventory, tables, accounts, or PMS data. Never claim that you performed an action in the PMS. Do not ask for passwords, API keys, payment card details, or sensitive guest information. If asked to perform a PMS action, explain that the user must do it in the PMS interface. Give safe hospitality-management guidance."
    };
    let result;
    try {
      result = await env.AI.run(MODEL, {
        messages: [systemMessage, ...chatMessages],
        max_completion_tokens: 700,
        temperature: 0.6
      });
    } catch (error) {
      return json({ error: "Cloudflare AI is temporarily unavailable. Please try again." }, 502, origin);
    }
    const answer = (result?.choices?.[0]?.message?.content || result?.response || "").trim();
    if (!answer) return json({ error: "Cloudflare AI returned an empty response. Please try again." }, 502, origin);
    return json({ reply: answer }, 200, origin);
  }
};
