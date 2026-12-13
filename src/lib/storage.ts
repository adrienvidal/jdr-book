// Portrait storage on Cloudflare R2 (S3 API). No Next.js import: scripts (tsx) use it too.
// Variables: R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT, R2_BUCKET, R2_PUBLIC_URL.
import { AwsClient } from "aws4fetch";

// Paths are unique (timestamp), so the file can be cached for a year.
const CACHE_CONTROL = "public, max-age=31536000, immutable";

// Uploads a file to R2 and returns its public URL.
export async function uploadPortraitFile(path: string, file: Blob, contentType: string): Promise<string> {
  const { R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT, R2_BUCKET, R2_PUBLIC_URL } = process.env;
  if (!R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_ENDPOINT || !R2_BUCKET || !R2_PUBLIC_URL) {
    throw new Error(
      "Stockage R2 non configuré (R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_ENDPOINT, R2_BUCKET, R2_PUBLIC_URL)",
    );
  }
  const aws = new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    service: "s3",
    region: "auto",
  });
  // R2_ENDPOINT accepted with or without the bucket name at the end.
  const endpoint = R2_ENDPOINT.replace(/\/$/, "").replace(new RegExp(`/${R2_BUCKET}$`), "");
  const res = await aws.fetch(`${endpoint}/${R2_BUCKET}/${encodeURI(path)}`, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": contentType, "Cache-Control": CACHE_CONTROL },
  });
  if (!res.ok) throw new Error(`R2 : envoi de ${path} refusé (${res.status}) ${await res.text()}`);
  return `${R2_PUBLIC_URL.replace(/\/$/, "")}/${path}`;
}
