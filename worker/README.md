# Shahanshah AI backend setup

The website UI and Worker source are committed. The AI endpoint is **not live** until you deploy the Worker and add its Gemini secret.

## Deploy using Cloudflare dashboard

1. Sign in at https://dash.cloudflare.com/ and open **Workers & Pages**.
2. Create a Worker named `shahanshah-ai`.
3. Open its editor and replace the starter code with the complete contents of `worker/index.js` from this repository.
4. In the Worker settings, open **Settings → Variables and Secrets**.
5. Add a plain-text variable named `FIREBASE_API_KEY` with the public Firebase Web API key from the `firebaseConfig.apiKey` field in `app.js`. This is the public Firebase web configuration value, not the Gemini secret.
6. Add a **Secret** named `GEMINI_API_KEY` and paste the new Gemini key directly into Cloudflare. Do not put it in GitHub files, app.js, or chat messages.
7. Deploy the Worker. Copy its HTTPS `workers.dev` URL.

## Connect the website

In `app.js`, replace the value of `SHAHANSHAH_AI_ENDPOINT` with your Worker URL, then commit the change. The Worker accepts authenticated Firebase users only and currently provides read-only AI chat. It does not read or modify PMS records.

## Important

- The GitHub Actions secret named `GEMINI_API_KEY` is not automatically available to a Cloudflare Worker. Add the same new key as a Cloudflare Worker Secret using the dashboard above.
- Do not share API keys in chat or commit them to the repository.
- The assistant supports Hindi, English, and Hinglish text. Voice input depends on browser speech-recognition support and microphone permission.
- Gemini free-tier limits apply. Avoid sending passwords, payment information, or private guest information.
- This is an initial integration. Test sign-in, normal PMS workflows, AI chat, and voice on both GitHub Pages and Firebase Hosting before relying on it operationally.
