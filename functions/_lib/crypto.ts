export interface Env {
  DB: D1Database;
  JWT_SECRET?: string;
}

export interface JwtClaims {
  sub: string;
  username: string;
  exp: number;
}

export const SESSION_COOKIE = 'vz_session';
export const DEFAULT_JWT_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days (2,592,000s)
const PBKDF2_ITERATIONS = 100_000;
const PBKDF2_KEY_BITS = 256; // 32 bytes
const DEV_FALLBACK_JWT_SECRET = 'vanguard-zero-local-dev-jwt-secret-change-in-prod';
const USERNAME_PATTERN = /^[a-zA-Z0-9_-]{3,24}$/;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new Error('Invalid hex string');
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlEncodeString(value: string): string {
  return base64UrlEncodeBytes(textEncoder.encode(value));
}

function base64UrlDecodeToBytes(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) {
    return null;
  }
  const padLen = (4 - (input.length % 4)) % 4;
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

export function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashPasswordPBKDF2(password: string, saltHex: string): Promise<string> {
  const saltBytes = hexToBytes(saltHex);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    PBKDF2_KEY_BITS
  );

  return bytesToHex(new Uint8Array(derivedBits));
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const aLower = a.toLowerCase();
  const bLower = b.toLowerCase();
  const maxLen = Math.max(aLower.length, bLower.length);
  let diff = aLower.length ^ bLower.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < aLower.length ? aLower.charCodeAt(i) : 0;
    const cb = i < bLower.length ? bLower.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

async function importHmacKey(secret: string, usages: Array<'sign' | 'verify'>): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usages
  );
}

export async function signJwt(
  payload: { sub: string; username: string },
  secret: string,
  ttlSeconds: number = DEFAULT_JWT_TTL_SECONDS
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const headerSegment = base64UrlEncodeString(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadSegment = base64UrlEncodeString(
    JSON.stringify({
      sub: payload.sub,
      username: payload.username,
      iat: now,
      exp: now + ttlSeconds,
    })
  );

  const signingInput = `${headerSegment}.${payloadSegment}`;
  const key = await importHmacKey(secret, ['sign']);
  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    textEncoder.encode(signingInput)
  );
  const signatureSegment = base64UrlEncodeBytes(new Uint8Array(signatureBuffer));
  return `${signingInput}.${signatureSegment}`;
}

export async function verifyJwt(token: string, secret: string): Promise<JwtClaims | null> {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [headerSegment, payloadSegment, signatureSegment] = parts;
  const headerBytes = base64UrlDecodeToBytes(headerSegment);
  const payloadBytes = base64UrlDecodeToBytes(payloadSegment);
  const signatureBytes = base64UrlDecodeToBytes(signatureSegment);
  if (!headerBytes || !payloadBytes || !signatureBytes) {
    return null;
  }

  try {
    const header = JSON.parse(textDecoder.decode(headerBytes)) as { alg?: unknown; typ?: unknown };
    if (header.alg !== 'HS256') {
      return null;
    }

    const key = await importHmacKey(secret, ['verify']);
    const signingInput = `${headerSegment}.${payloadSegment}`;
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      signatureBytes,
      textEncoder.encode(signingInput)
    );
    if (!valid) {
      return null;
    }

    const parsed = JSON.parse(textDecoder.decode(payloadBytes)) as {
      sub?: unknown;
      username?: unknown;
      exp?: unknown;
    };

    if (
      typeof parsed.sub !== 'string' ||
      parsed.sub.length === 0 ||
      typeof parsed.username !== 'string' ||
      parsed.username.length === 0 ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) {
      return null;
    }

    return {
      sub: parsed.sub,
      username: parsed.username,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function getJwtSecret(env: Env): string {
  return env.JWT_SECRET || DEV_FALLBACK_JWT_SECRET;
}

export function extractToken(request: Request): string | null {
  const authHeader = request.headers.get('Authorization');
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1].trim().length > 0) {
      return match[1].trim();
    }
  }

  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(';');
  for (const part of cookies) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key === SESSION_COOKIE) {
      const rawVal = part.slice(eqIndex + 1).trim();
      if (!rawVal) return null;
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }

  return null;
}

function isHttpsRequest(request: Request): boolean {
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildSessionCookie(token: string, request: Request): string {
  const securePart = isHttpsRequest(request) ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${DEFAULT_JWT_TTL_SECONDS}${securePart}`;
}

export function buildClearCookie(request: Request): string {
  const securePart = isHttpsRequest(request) ? '; Secure' : '';
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${securePart}`;
}

export function jsonResponse(
  data: unknown,
  status: number = 200,
  extraHeaders?: Record<string, string>
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  if (extraHeaders) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      headers.set(key, value);
    }
  }
  return new Response(JSON.stringify(data), { status, headers });
}

export function normalizeUsername(raw: string): string {
  if (typeof raw !== 'string') {
    throw new Error('Username must be 3-24 characters using letters, numbers, underscores, or hyphens.');
  }
  const trimmed = raw.trim();
  if (!USERNAME_PATTERN.test(trimmed)) {
    throw new Error('Username must be 3-24 characters using letters, numbers, underscores, or hyphens.');
  }
  return trimmed;
}

export function sanitizeHighestWave(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return 0;
  }
  return Math.floor(num);
}

export function parseSaveJson(raw: string | null | undefined): Record<string, unknown> | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function logEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  details?: Record<string, unknown>
): void {
  const payload = JSON.stringify({
    level,
    event,
    ts: new Date().toISOString(),
    ...(details ?? {}),
  });
  if (level === 'error') {
    console.error(payload);
  } else if (level === 'warn') {
    console.warn(payload);
  } else {
    console.log(payload);
  }
}
