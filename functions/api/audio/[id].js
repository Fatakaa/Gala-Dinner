import { json, isAdmin } from "../_lib/auth.js";
import { hasAccess } from "../_lib/access.js";
import { getAudio } from "../_lib/s3.js";
export async function onRequestGet({ request, params, env }) {
  const authorized = await isAdmin(request, env) || await hasAccess(request, env, ["listen"]);
  if (!authorized) return json({ error: "Listen password required." }, 401);
  const row = await env.DB.prepare("SELECT audio_key, mime_type FROM recordings WHERE id = ? AND is_demo = 0").bind(params.id).first();
  if (!row?.audio_key) return json({ error: "Recording not found." }, 404);
  try {
    const result = await getAudio(env, row.audio_key);
    if (!result.ok) return json({ error: "Audio is unavailable." }, result.status === 404 ? 404 : 502);
    const headers = new Headers({ "Content-Type": row.mime_type || "audio/webm", "Cache-Control": "private, no-store", "Accept-Ranges": "none" });
    return new Response(result.body, { status: 200, headers });
  } catch { return json({ error: "Could not retrieve audio." }, 502); }
}
