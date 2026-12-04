import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} from "@aws-sdk/client-s3";

const ENDPOINT = "https://t3.storage.dev";

function getClient(env) {
  const { TIGRIS_BUCKET, TIGRIS_ACCESS_KEY_ID, TIGRIS_SECRET_ACCESS_KEY } = env;

  if (!TIGRIS_BUCKET || !TIGRIS_ACCESS_KEY_ID || !TIGRIS_SECRET_ACCESS_KEY) {
    throw new Error("Tigris storage credentials are not configured.");
  }

  return new S3Client({
    region: "auto",
    endpoint: env.TIGRIS_ENDPOINT || ENDPOINT,
    credentials: {
      accessKeyId: TIGRIS_ACCESS_KEY_ID,
      secretAccessKey: TIGRIS_SECRET_ACCESS_KEY
    }
  });
}

function describeError(error, operation) {
  const status = error?.$metadata?.httpStatusCode;
  const code = error?.name || "UnknownError";
  const message = String(error?.message || "Unknown storage error").slice(0, 300);
  return new Error(
    `Tigris ${operation} failed${status ? ` (${status})` : ""}: ${code}: ${message}`
  );
}

export async function putAudio(env, key, buffer, mime) {
  const client = getClient(env);
  try {
    await client.send(new PutObjectCommand({
      Bucket: env.TIGRIS_BUCKET,
      Key: key,
      Body: buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer),
      ContentType: mime || "application/octet-stream"
    }));
  } catch (error) {
    throw describeError(error, "upload");
  } finally {
    client.destroy();
  }
}

export async function getAudio(env, key) {
  const client = getClient(env);
  try {
    const result = await client.send(new GetObjectCommand({
      Bucket: env.TIGRIS_BUCKET,
      Key: key
    }));
    const body = result.Body?.transformToWebStream
      ? result.Body.transformToWebStream()
      : result.Body;

    if (!body) return new Response(null, { status: 502 });

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": result.ContentType || "application/octet-stream",
        "Cache-Control": "public, max-age=300",
        "Accept-Ranges": "none"
      }
    });
  } catch (error) {
    client.destroy();
    const status = error?.$metadata?.httpStatusCode || 502;
    if (status === 404 || error?.name === "NoSuchKey" || error?.name === "NotFound") {
      return new Response(null, { status: 404 });
    }
    throw describeError(error, "download");
  }
}

export async function deleteAudio(env, key) {
  const client = getClient(env);
  try {
    await client.send(new DeleteObjectCommand({
      Bucket: env.TIGRIS_BUCKET,
      Key: key
    }));
  } catch (error) {
    if (error?.$metadata?.httpStatusCode !== 404 &&
        error?.name !== "NoSuchKey" &&
        error?.name !== "NotFound") {
      throw describeError(error, "delete");
    }
  } finally {
    client.destroy();
  }
}
