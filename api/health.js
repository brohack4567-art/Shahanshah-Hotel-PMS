// Safe deployment diagnostics for Shahanshah PMS.
// This endpoint reports configuration presence only; it never returns secret values.
module.exports = function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET");
    return res.end(JSON.stringify({ ok: false, error: "Use GET." }));
  }

  const hasGeminiKey = Boolean(
    String(process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || process.env.GOOGLE_GEMINI_API_KEY || "").trim()
  );
  const hasFirebaseKey = Boolean(
    String(process.env.FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "").trim()
  );
  const model = String(process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();

  res.statusCode = hasGeminiKey && hasFirebaseKey ? 200 : 503;
  return res.end(JSON.stringify({
    ok: hasGeminiKey && hasFirebaseKey,
    service: "Shahanshah PMS AI",
    endpoint: "/api/chat",
    configuration: {
      geminiApiKeyPresent: hasGeminiKey,
      firebaseVerificationKeyPresent: hasFirebaseKey,
      model
    },
    nextStep: !hasGeminiKey
      ? "Add GEMINI_API_KEY in Vercel Project Settings → Environment Variables for Production, then redeploy."
      : !hasFirebaseKey
        ? "Add FIREBASE_API_KEY in Vercel Project Settings → Environment Variables for Production, then redeploy."
        : "Configuration variables are present. Send a test message in the PMS and inspect the returned error if it still fails."
  }));
};
