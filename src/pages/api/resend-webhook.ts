import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { ensureSchema, db } from '../../lib/db';

export const prerender = false;

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Checks the Svix signature Resend puts on every webhook so strangers cannot delete subscribers. */
async function verify(secret: string, id: string, ts: string, body: string, header: string): Promise<boolean> {
  if (!id || !ts || !header) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', b64ToBytes(secret.replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  let expected = '';
  for (const b of sig) expected += String.fromCharCode(b);
  expected = btoa(expected);
  return header.split(' ').some((part) => {
    const [, value] = part.split(',');
    if (!value || value.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < value.length; i++) diff |= value.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  });
}

export const POST: APIRoute = async ({ request }) => {
  const secret = (env as any).RESEND_WEBHOOK_SECRET as string | undefined;
  if (!secret) return new Response('Webhook not configured', { status: 503 });
  const body = await request.text();
  const ok = await verify(secret, request.headers.get('svix-id') || '', request.headers.get('svix-timestamp') || '', body, request.headers.get('svix-signature') || '').catch(() => false);
  if (!ok) return new Response('Bad signature', { status: 401 });

  let event: any;
  try { event = JSON.parse(body); } catch { return new Response('Bad request', { status: 400 }); }
  if (event?.type === 'contact.updated' && event.data?.unsubscribed === true && typeof event.data.email === 'string') {
    await ensureSchema();
    await db().prepare('DELETE FROM subscribers WHERE email = ?').bind(event.data.email.trim().toLowerCase()).run();
  }
  return new Response('ok');
};
