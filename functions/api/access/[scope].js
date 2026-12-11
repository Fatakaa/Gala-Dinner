import { json } from "../_lib/auth.js";
import { createAccessToken, passwordMatches } from "../_lib/access.js";

export async function onRequestPost({ request, params, env }) {
  const scope = String(params.scope || "").toLowerCase();
  if (scope !== "listen" && scope !== "progress") return json({ error: "Invalid access area." }, 404);
  const secret = scope === "listen" ? env.LISTEN_PASSWORD : env.PROGRESS_PASSWORD;
  if (!secret) return json({ error: `The ${scope} password is not configured.` }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (!passwordMatches(body?.password || "", secret)) return json({ error: "Incorrect password. Please try again." }, 401);
  const token = await createAccessToken(scope, secret);
  return json({ ok: true, token, expiresIn: 1800 });
}
