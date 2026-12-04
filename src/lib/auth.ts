import { env } from 'cloudflare:workers';

const enc = new TextEncoder();
const COOKIE = 'jw_admin';
const MAX_AGE = 60 * 60 * 24 * 14; // stay signed in for 14 days

export function adminConfigured(): boolean {
  return Boolean((env as any).ADMIN_PASSWORD);
}

function secret(): string {
  return (env as any).SESSION_SECRET || (env as any).ADMIN_PASSWORD || '';
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export async function passwordOk(input: string): Promise<boolean> {
  const real = (env as any).ADMIN_PASSWORD as string | undefined;
  if (!real) return false;
  // Compare hashes so the comparison time does not leak the password length.
  const a = await crypto.subtle.digest('SHA-256', enc.encode(input));
  const b = await crypto.subtle.digest('SHA-256', enc.encode(real));
  return safeEqual(new Uint8Array(a).join(','), new Uint8Array(b).join(','));
}

export async function sessionCookie(): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const value = `${exp}.${await hmac(String(exp))}`;
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${MAX_AGE}`;
}

export function clearCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}

export async function isAdmin(request: Request): Promise<boolean> {
  if (!adminConfigured()) return false;
  const cookie = request.headers.get('cookie') || '';
  const m = cookie.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!m) return false;
  const [exp, sig] = m.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, await hmac(exp));
}

/** Blocks forms posted from other websites. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  return new URL(origin).host === new URL(request.url).host;
}
