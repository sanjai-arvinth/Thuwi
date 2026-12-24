import crypto from "node:crypto";

/**
 * Minimal S3-compatible GET / PUT / DELETE with AWS Signature V4 — works with Backblaze B2,
 * Cloudflare R2, MinIO, Wasabi and AWS itself. No SDK, no extra dependency.
 */

export interface S3Config {
  endpoint: string; // e.g. https://s3.us-west-004.backblazeb2.com
  region: string; // e.g. us-west-004 ("auto" for R2)
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  prefix: string; // e.g. "thuwi/"
}

export function s3FromEnv(): S3Config | null {
  const e = process.env;
  if (!e.BACKUP_S3_ENDPOINT || !e.BACKUP_S3_BUCKET || !e.BACKUP_S3_ACCESS_KEY_ID || !e.BACKUP_S3_SECRET_ACCESS_KEY) return null;
  return {
    endpoint: e.BACKUP_S3_ENDPOINT.replace(/\/+$/, ""),
    region: e.BACKUP_S3_REGION || "auto",
    bucket: e.BACKUP_S3_BUCKET,
    accessKeyId: e.BACKUP_S3_ACCESS_KEY_ID,
    secretAccessKey: e.BACKUP_S3_SECRET_ACCESS_KEY,
    prefix: e.BACKUP_S3_PREFIX ?? "thuwi/",
  };
}

const sha256 = (data: string | Buffer) => crypto.createHash("sha256").update(data).digest("hex");
const hmac = (key: Buffer | string, data: string) => crypto.createHmac("sha256", key).update(data).digest();

/** RFC 3986 encoding per path segment, as SigV4 requires. */
function encodePath(p: string) {
  return p
    .split("/")
    .map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join("/");
}

/** Build the SigV4 Authorization header. Exported so it can be checked against AWS's published example. */
export function signV4(o: {
  method: string;
  url: URL;
  headers: Record<string, string>; // must include host, x-amz-date, x-amz-content-sha256
  payloadHash: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  service?: string;
}) {
  const service = o.service ?? "s3";
  const amzDate = o.headers["x-amz-date"];
  const date = amzDate.slice(0, 8);
  const names = Object.keys(o.headers)
    .map((k) => k.toLowerCase())
    .sort();
  const lower = Object.fromEntries(Object.entries(o.headers).map(([k, v]) => [k.toLowerCase(), v.trim()]));
  const canonicalHeaders = names.map((k) => `${k}:${lower[k]}\n`).join("");
  const signedHeaders = names.join(";");
  const query = [...o.url.searchParams.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");
  const canonical = [o.method, encodePath(decodeURIComponent(o.url.pathname)), query, canonicalHeaders, signedHeaders, o.payloadHash].join("\n");
  const scope = `${date}/${o.region}/${service}/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n");
  const kDate = hmac(`AWS4${o.secretAccessKey}`, date);
  const kSigning = hmac(hmac(hmac(kDate, o.region), service), "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(toSign).digest("hex");
  return `AWS4-HMAC-SHA256 Credential=${o.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
}

async function send(cfg: S3Config, method: "GET" | "PUT" | "DELETE", key: string, body?: Buffer, contentType?: string) {
  const url = new URL(`${cfg.endpoint}/${cfg.bucket}/${encodePath(cfg.prefix + key)}`);
  const payloadHash = sha256(body ?? "");
  const amzDate = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const headers: Record<string, string> = {
    host: url.host,
    ...(contentType ? { "content-type": contentType } : {}),
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  const authorization = signV4({ method, url, headers, payloadHash, ...cfg });
  const { host: _host, ...sendHeaders } = headers;
  return fetch(url, {
    method,
    headers: { ...sendHeaders, authorization },
    body: body ? new Uint8Array(body) : undefined,
    signal: AbortSignal.timeout(120_000),
  });
}

async function failure(what: string, res: Response) {
  const text = await res.text().catch(() => "");
  const code = /<Code>([^<]+)<\/Code>/.exec(text)?.[1];
  return new Error(`${what}: HTTP ${res.status}${code ? ` ${code}` : text ? ` ${text.slice(0, 160)}` : ""}`);
}

export async function putObject(cfg: S3Config, key: string, body: Buffer, contentType = "application/gzip") {
  const res = await send(cfg, "PUT", key, body, contentType);
  if (!res.ok) throw await failure("Cloud upload failed", res);
}

/** The object's bytes, or null if it doesn't exist. */
export async function getObject(cfg: S3Config, key: string): Promise<Buffer | null> {
  const res = await send(cfg, "GET", key);
  if (res.status === 404) return null;
  if (!res.ok) throw await failure("Cloud download failed", res);
  return Buffer.from(await res.arrayBuffer());
}

export async function deleteObject(cfg: S3Config, key: string) {
  const res = await send(cfg, "DELETE", key);
  if (!res.ok && res.status !== 404) throw await failure("Cloud delete failed", res);
}
