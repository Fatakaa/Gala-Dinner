import { json, createSession, sessionCookie } from "../_lib/auth.js";
export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ error: "Admin password is not configured." }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const supplied = String(body?.password || "");
  const a = new TextEncoder().encode(supplied);
  const b = new TextEncoder().encode(env.ADMIN_PASSWORD);
  if (a.length !== b.length) return json({ error: "Incorrect password." }, 401);
  let diff = 0; for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  if (diff) return json({ error: "Incorrect password." }, 401);
  const token = await createSession(env.ADMIN_PASSWORD);
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token) });
}
