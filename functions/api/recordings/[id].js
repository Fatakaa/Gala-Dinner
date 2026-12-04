import { json, isAdmin } from "../_lib/auth.js";
import { deleteAudio } from "../_lib/s3.js";
export async function onRequestDelete({ request, params, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "Unauthorized." }, 401);
  const row = await env.DB.prepare("SELECT audio_key FROM recordings WHERE id = ? AND is_demo = 0").bind(params.id).first();
  if (!row) return json({ error: "Recording not found." }, 404);
  try {
    if (row.audio_key) await deleteAudio(env, row.audio_key);
    await env.DB.prepare("DELETE FROM recordings WHERE id = ? AND is_demo = 0").bind(params.id).run();
    return json({ ok: true });
  } catch { return json({ error: "Could not delete recording." }, 502); }
}

export async function onRequestPatch({ request, params, env }) {
  if (!(await isAdmin(request, env))) return json({ error: "Unauthorized." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const name = body?.name == null ? null : String(body.name).trim().slice(0, 100) || null;
  const recipient = body?.recipient == null ? null : String(body.recipient).trim().slice(0, 100) || null;
  const existing = await env.DB.prepare("SELECT id, is_anonymous FROM recordings WHERE id = ? AND is_demo = 0").bind(params.id).first();
  if (!existing) return json({ error: "Recording not found." }, 404);
  await env.DB.prepare("UPDATE recordings SET participant_name = ?, recipient_name = ? WHERE id = ? AND is_demo = 0")
    .bind(existing.is_anonymous ? null : name, recipient, params.id).run();
  return json({ ok: true, name: existing.is_anonymous ? null : name, recipient });
}
