import { env } from 'cloudflare:workers';
import { site } from '../site.config';

export function mailConfigured(): boolean {
  return Boolean((env as any).RESEND_API_KEY);
}

export function siteUrl(request?: Request): string {
  const v = (env as any).SITE_URL as string | undefined;
  return (v || (request ? new URL(request.url).origin : '')).replace(/\/$/, '');
}

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function sendEmail(opts: { to: string; subject: string; html: string; replyTo?: string; from?: string }): Promise<boolean> {
  const key = (env as any).RESEND_API_KEY as string | undefined;
  if (!key) { console.log('[mail] RESEND_API_KEY not set; skipped email to', opts.to); return false; }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: opts.from || site.newsletterFrom,
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
      ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
    }),
  });
  if (!res.ok) console.error('[mail] Resend error', res.status, await res.text());
  return res.ok;
}

/** Adds a confirmed subscriber to the Resend contact list (used for newsletters). */
export async function addResendContact(email: string, firstName: string): Promise<boolean> {
  const key = (env as any).RESEND_API_KEY as string | undefined;
  if (!key) return false;
  const res = await fetch('https://api.resend.com/contacts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, first_name: firstName || undefined, unsubscribed: false }),
  });
  if (!res.ok) console.error('[mail] Resend contact error', res.status, await res.text());
  return res.ok;
}

export function emailShell(inner: string): string {
  return `<div style="background:#F4F1EA;padding:32px 16px;font-family:Georgia,'Times New Roman',serif"><div style="max-width:560px;margin:0 auto;background:#ffffff;border-top:4px solid #0F2847;padding:36px 32px;color:#14233A;font-size:16px;line-height:1.7">${inner}<p style="margin:32px 0 0;font-size:13px;color:#5B6B82">${escapeHtml(site.name)} · ${escapeHtml(site.bookTitle)}</p></div></div>`;
}
