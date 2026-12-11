import { json, isAdmin } from "./_lib/auth.js";
import { hasAccess } from "./_lib/access.js";
import { putAudio } from "./_lib/s3.js";
const ALBUMS = new Set(["exp", "sec", "new", "bhd"]);
const MAX_AUDIO = 25 * 1024 * 1024;
function mapRow(r) {
  return { id: r.id, album: r.album_id, q: r.question_index, pid: r.participant_label, name: r.participant_name, anon: !!r.is_anonymous, dur: r.duration_seconds, sim: !!r.is_demo, to: r.recipient_name, audioUrl: r.audio_key ? `/api/audio/${encodeURIComponent(r.id)}` : null, createdAt: r.created_at };
}
export async function onRequestGet({ request, env }) {
  try {
    // The public summary exposes aggregate counts only, never names or recording metadata.
    if (new URL(request.url).searchParams.get("summary") === "1") {
      const { results = [] } = await env.DB.prepare("SELECT album_id, COUNT(*) AS total FROM recordings WHERE is_demo = 0 GROUP BY album_id").all();
      const counts = { exp: 0, sec: 0, new: 0, bhd: 0 };
      for (const row of results) if (Object.prototype.hasOwnProperty.call(counts, row.album_id)) counts[row.album_id] = Number(row.total) || 0;
      return json({ counts });
    }
    const admin = await isAdmin(request, env);
    const listenAccess = admin || await hasAccess(request, env, ["listen"]);
    const progressAccess = admin || await hasAccess(request, env, ["progress"]);
    if (!listenAccess && !progressAccess) return json({ error: "Password required." }, 401);
    if (listenAccess) {
      const { results = [] } = await env.DB.prepare(`SELECT id, album_id, question_index, participant_label, participant_name, is_anonymous, recipient_name, duration_seconds, audio_key, is_demo, created_at FROM recordings WHERE is_demo = 0 ORDER BY created_at ASC`).all();
      const recordings = results.map(mapRow);
      // The Listen password does not expose participant labels used by the Progress view.
      if (!admin) for (const recording of recordings) delete recording.pid;
      return json({ recordings });
    }
    // Progress receives only the fields needed to build its participant/album matrix.
    const { results = [] } = await env.DB.prepare(`SELECT album_id, participant_label FROM recordings WHERE is_demo = 0 ORDER BY created_at ASC`).all();
    return json({ recordings: results.map(r => ({ album: r.album_id, pid: r.participant_label })) });
  } catch (e) { return json({ error: "Could not load recordings." }, 500); }
}
export async function onRequestPost({ request, env }) {
  try {
    const form = await request.formData();
    const album = String(form.get("album") || "");
    const q = Number(form.get("q"));
    const duration = Math.max(1, Math.min(3600, Number(form.get("duration")) || 1));
    const anon = form.get("anon") === "true";
    const name = anon ? null : String(form.get("name") || "").trim().slice(0, 100) || null;
    const pid = anon ? null : String(form.get("pid") || name || "Guest").trim().slice(0, 100);
    const recipient = String(form.get("recipient") || "").trim().slice(0, 100) || null;
    const file = form.get("audio");
    if (!ALBUMS.has(album) || !Number.isInteger(q) || q < 0 || q > 3) return json({ error: "Invalid album or question." }, 400);
    if (!(file instanceof File) || !file.size || file.size > MAX_AUDIO) return json({ error: "Audio file is missing or exceeds the 25 MB limit." }, 400);
    if (!/^audio\/(webm|mp4|ogg|wav|mpeg|aac)/i.test(file.type || "")) return json({ error: "Unsupported audio format." }, 415);
    const albumCount = await env.DB.prepare("SELECT COUNT(*) AS n FROM recordings WHERE album_id = ? AND is_demo = 0").bind(album).first();
    if ((albumCount?.n || 0) >= 70) return json({ error: "This album is full." }, 409);
    if (pid) {
      const people = await env.DB.prepare("SELECT COUNT(DISTINCT participant_label) AS n FROM recordings WHERE participant_label IS NOT NULL AND is_demo = 0").first();
      const already = await env.DB.prepare("SELECT 1 AS found FROM recordings WHERE participant_label = ? AND is_demo = 0 LIMIT 1").bind(pid).first();
      if (!already && (people?.n || 0) >= 70) return json({ error: "Participant capacity is full." }, 409);
    }
    const id = crypto.randomUUID();
    // Remove MIME parameters such as ";codecs=opus" before deriving the extension.
    const mimeType = String(file.type || "audio/webm").split(";")[0].trim().toLowerCase();
    const ext = (mimeType.split("/")[1] || "webm").replace(/[^a-z0-9]/gi, "").slice(0, 8) || "webm";
    const audioKey = `recordings/${new Date().toISOString().slice(0, 10)}/${id}.${ext}`;
    await putAudio(env, audioKey, await file.arrayBuffer(), mimeType);
    const now = new Date().toISOString();
    try {
      await env.DB.prepare(`INSERT INTO recordings (id, album_id, question_index, participant_label, participant_name, is_anonymous, recipient_name, duration_seconds, audio_key, mime_type, file_size_bytes, is_demo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`)
        .bind(id, album, q, pid, name, anon ? 1 : 0, recipient, duration, audioKey, mimeType, file.size, now).run();
    } catch (e) {
      try { const { deleteAudio } = await import("./_lib/s3.js"); await deleteAudio(env, audioKey); } catch {}
      throw e;
    }
    return json({ recording: { id, album, q, pid, name, anon, dur: duration, sim: false, to: recipient, audioUrl: `/api/audio/${encodeURIComponent(id)}`, createdAt: now } }, 201);
  } catch (e) {
    return json({ error: e?.message?.includes("Tigris") ? e.message : "Could not save recording. Please try again." }, 500);
  }
}
