ONEderland Gala 2026 – Voice Guestbook
Cloudflare Pages + Pages Functions + D1 + Tigris S3-compatible storage

FILES
- index.html: guest-facing site
- admin.html: administrator interface (password protected by server-side API)
- styles.css / admin.css: original styling, retained
- functions/api/: backend API routes
- schema.sql: reference D1 schema matching the table created in your database

REQUIRED CLOUDFLARE PAGES SETTINGS (Production)
D1 binding: DB -> onederland-gala
Secrets: ADMIN_PASSWORD, LISTEN_PASSWORD, PROGRESS_PASSWORD, TIGRIS_ACCESS_KEY_ID, TIGRIS_SECRET_ACCESS_KEY
Text variables: TIGRIS_BUCKET=onederland-gala-audio, TIGRIS_ENDPOINT=https://t3.storage.dev

IMPORTANT
1. Do not add secrets to GitHub, HTML, CSS, or JavaScript. Keep them in Cloudflare Pages Settings > Variables and secrets.
2. The Tigris access key must have Read-write permission for only the onederland-gala-audio bucket. Admin access and all-bucket access must remain OFF.
3. Production guest recordings are uploaded as audio files to Tigris. Only metadata is stored in D1. No audio Base64 is stored in localStorage or D1.
4. Demo recordings in Admin are local, simulated display-only entries. Reset demo data removes only those local demo entries; it does not delete real recordings.
5. Audio uploads are limited to 25 MB per recording.
6. Admin login uses an HttpOnly, Secure, SameSite=Strict session cookie valid for 8 hours.
7. Listen and Progress use separate server-verified passwords: LISTEN_PASSWORD and PROGRESS_PASSWORD. Their scoped access tokens are kept only in page memory, expire after 30 minutes, and are required by protected recording APIs. Opening either section from the home page asks for its password again.
8. The public homepage summary exposes aggregate album counts only; recording names and metadata require a Listen or Progress token (or an administrator session). Audio files require a Listen token or administrator session.
9. This version does not import any old localStorage recordings. Existing local browser data remains untouched in that browser.

DEPLOYMENT
Commit and push the contents of this folder to the connected GitHub repository. Cloudflare Pages will build/deploy automatically. Do not set a build command. Keep Build output directory as the repository root (.). The functions/ directory must be at the repository root.

AFTER DEPLOYMENT TESTS
- Open / and confirm album cards load.
- Record and upload a short real audio clip.
- Open the same site on another device and confirm the recording appears and plays.
- Open /admin.html, sign in, check the library, and test deleting a disposable test recording.

SECURITY NOTE
No rate limiting or Turnstile is included yet. Before sharing the public URL widely, add Cloudflare Turnstile and server-side rate limiting/abuse controls. Do not expose the admin URL as a security measure; the API enforces authentication.
