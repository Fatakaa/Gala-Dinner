const encoder = new TextEncoder();
const TOKEN_TTL_MS = 30 * 60 * 1000;

function b64url(bytes) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}
function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
export function passwordMatches(supplied, expected) {
  if (typeof expected !== "string" || !expected) return false;
  return equalBytes(encoder.encode(String(supplied)), encoder.encode(expected));
}
export async function createAccessToken(scope, secret) {
  const payload = b64url(encoder.encode(JSON.stringify({ scope, exp: Date.now() + TOKEN_TTL_MS })));
  return `${payload}.${b64url(await sign(payload, secret))}`;
}
export async function hasAccess(request, env, allowedScopes = []) {
  const header = request.headers.get("Authorization") || "";
  const match = header.match(/^Bearer\s+([A-Za-z0-9_.-]+)$/i);
  if (!match) return false;
  const token = match[1];
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    if (!allowedScopes.includes(data.scope) || Number(data.exp) <= Date.now()) return false;
    const secret = data.scope === "listen" ? env.LISTEN_PASSWORD : data.scope === "progress" ? env.PROGRESS_PASSWORD : null;
    if (!secret) return false;
    return equalBytes(fromB64url(signature), await sign(payload, secret));
  } catch { return false; }
}
