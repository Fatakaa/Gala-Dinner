const enc = new TextEncoder();
const REGION = "auto";
const SERVICE = "s3";
const ENDPOINT = "https://t3.storage.dev";

const hex = bytes =>
  [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");

async function sha256(value) {
  return hex(await crypto.subtle.digest("SHA-256", value));
}

async function hmac(key, value) {
  const k = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(value)));
}

async function signingKey(secret, date) {
  const kDate = await hmac(enc.encode("AWS4" + secret), date);
  const kRegion = await hmac(kDate, REGION);
  const kService = await hmac(kRegion, SERVICE);
  return hmac(kService, "aws4_request");
}

function encodeKeyPath(key) {
  return "/" + key.split("/").map(segment => encodeURIComponent(segment)).join("/");
}

export async function s3Request(env, method, key, body = null, mime = "application/octet-stream") {
  const bucket = env.TIGRIS_BUCKET;
  const accessKey = env.TIGRIS_ACCESS_KEY_ID;
  const secretKey = env.TIGRIS_SECRET_ACCESS_KEY;

  if (!bucket || !accessKey || !secretKey) {
    throw new Error("Tigris storage credentials are not configured.");
  }

  const endpoint = new URL(env.TIGRIS_ENDPOINT || ENDPOINT);
  // Tigris standard addressing: https://<bucket>.t3.storage.dev/<key>
  const host = `${bucket}.${endpoint.host}`;
  const path = encodeKeyPath(key);
  const url = `${endpoint.protocol}//${host}${path}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = body
    ? await sha256(body)
    : await sha256(new Uint8Array());

  const headers = new Headers({
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate
  });

  if (method === "PUT") {
    headers.set("content-type", mime);
  }

  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}`;
  const signedHeaders = "host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest =
    `${method}\n${path}\n\n${canonicalHeaders}\n${signedHeaders}\n${payloadHash}`;

  const scope = `${date}/${REGION}/${SERVICE}/aws4_request`;
  const stringToSign =
    `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${await sha256(enc.encode(canonicalRequest))}`;

  const keyBytes = await signingKey(secretKey, date);
  const signature = hex(await hmac(keyBytes, stringToSign));

  headers.set(
    "Authorization",
    `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  );

  return fetch(url, {
    method,
    headers,
    body: method === "PUT" ? body : undefined
  });
}

export async function putAudio(env, key, buffer, mime) {
  const response = await s3Request(env, "PUT", key, buffer, mime);
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Tigris upload failed (${response.status}): ${detail}`);
  }
}

export async function getAudio(env, key) {
  return s3Request(env, "GET", key);
}

export async function deleteAudio(env, key) {
  const response = await s3Request(env, "DELETE", key);
  if (!response.ok && response.status !== 404) {
    throw new Error(`Tigris delete failed (${response.status}).`);
  }
}
