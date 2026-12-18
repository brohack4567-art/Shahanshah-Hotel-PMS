# Shahanshah PMS — Hotel + Restaurant Management

Responsive web app starter for hotel and restaurant operations.

## Modules
- Email/password account creation, sign-in and password reset
- Hotel reservations, rooms/housekeeping and guest directory
- Restaurant POS, food menu, kitchen order workflow, inventory and table status
- Hotel billing and restaurant sales summaries
- Automatic save, manual save, local recovery, JSON backup and restore
- Per-user Firestore workspace and starter Firestore security rules

## Firebase setup required
This project intentionally does not use a fake login. To activate account login and cloud saving:

1. Create a project at https://console.firebase.google.com/.
2. Add a Firebase Web App and copy its config.
3. Enable **Email/Password** in Authentication → Sign-in method.
4. Add your hosting domain under Authentication → Settings → Authorized domains.
5. Create a Firestore database.
6. Replace the six YOUR_... placeholders in app.js with your Firebase web config.
7. Publish firestore.rules in Firestore → Rules.
8. Host the complete folder on HTTPS (GitHub Pages or Firebase Hosting).

## Run locally
Do not open index.html with file://. Use VS Code Live Server or run `python -m http.server 8000`, then visit http://localhost:8000.

## Security / production notes
This is a starter/demo, not a complete production hotel ERP. Before using real customer or payment information, add staff roles, audit logs, stronger validation, backup policies, privacy notices and tested operational workflows. Never put service-account credentials or private keys in browser code. No payment card data is collected. Recipe-level ingredient deductions are not yet integrated.
