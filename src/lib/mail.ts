import { env } from 'cloudflare:workers';
import { site } from '../site.config';
import { getMeta, setMeta } from './db';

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

/** Finds (or creates once) the Resend "Newsletter" segment that newsletters are sent to. */
export async function getSegmentId(): Promise<string | null> {
  const key = (env as any).RESEND_API_KEY as string | undefined;
  if (!key) return null;
  const saved = await getMeta('resend_segment_id');
  if (saved) return saved;
  const res = await fetch('https://api.resend.com/segments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Newsletter' }),
  });
  if (!res.ok) { console.error('[mail] Resend segment error', res.status, await res.text()); return null; }
  const id = ((await res.json()) as any).id as string;
  await setMeta('resend_segment_id', id);
  return id;
}

/** Adds a confirmed subscriber to the Resend Newsletter segment. */
export async function addResendContact(email: string, firstName: string): Promise<boolean> {
  const key = (env as any).RESEND_API_KEY as string | undefined;
  if (!key) return false;
  const segment = await getSegmentId();
  const res = await fetch('https://api.resend.com/contacts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, first_name: firstName || undefined, unsubscribed: false, ...(segment ? { segments: [{ id: segment }] } : {}) }),
  });
  if (res.ok) return true;
  console.error('[mail] Resend contact error', res.status, await res.text());
  // Already exists (for example, they unsubscribed earlier and are now signing up again): switch them back on.
  const fix = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(email)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ unsubscribed: false }),
  });
  return fix.ok;
}

/** Marks a contact unsubscribed in Resend so they stop receiving newsletters. */
export async function unsubscribeResendContact(email: string): Promise<boolean> {
  const key = (env as any).RESEND_API_KEY as string | undefined;
  if (!key) return false;
  const res = await fetch(`https://api.resend.com/contacts/${encodeURIComponent(email)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ unsubscribed: true }),
  });
  return res.ok;
}

/** Sends the welcome email. withChapter adds the two free PDFs. */
export async function sendWelcome(opts: { to: string; firstName: string; withChapter: boolean; base: string }): Promise<boolean> {
  const { to, firstName, withChapter, base } = opts;
  const hello = `Welcome${firstName ? ', ' + escapeHtml(firstName) : ''}.`;
  const body = withChapter
    ? `<p>${hello}</p><p>Here are your free resources:</p><p><a href="${base}${site.chapterOnePdf}" style="color:#0F2847">Download Chapter 1 of ${escapeHtml(site.bookTitle)}</a><br><a href="${base}${site.studySheetPdf}" style="color:#0F2847">Download the Mat Reflections Study Sheet</a></p><p>You’ll also receive new Mat Notes articles by email. Reply any time—Jeremy reads every message.</p>`
    : `<p>${hello}</p><p>You’re on the list. New Mat Notes will arrive in your inbox, and you can reply to any email—Jeremy reads every message.</p><p>While you’re here, you can also grab a free sample: <a href="${base}${site.chapterOnePdf}" style="color:#0F2847">Chapter 1 of ${escapeHtml(site.bookTitle)}</a>.</p>`;
  return sendEmail({ to, subject: withChapter ? `Your free chapter — ${site.bookTitle}` : `You’re subscribed — ${site.name}`, html: emailShell(body), replyTo: site.replyTo });
}

/** Creates a Resend broadcast and sends it to the whole Newsletter segment. */
export async function sendBroadcast(opts: { name: string; subject: string; html: string }): Promise<{ ok: boolean; id?: string; error?: string }> {
  const key = (env as any).RESEND_API_KEY as string | undefined;
  if (!key) return { ok: false, error: 'Email sending is not set up yet (no Resend key).' };
  const segment = await getSegmentId();
  if (!segment) return { ok: false, error: 'Could not find or create the Newsletter list in Resend.' };
  const res = await fetch('https://api.resend.com/broadcasts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ segment_id: segment, from: site.newsletterFrom, reply_to: [site.replyTo], subject: opts.subject, name: opts.name, html: opts.html, send: true }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) { console.error('[mail] Resend broadcast error', res.status, JSON.stringify(data)); return { ok: false, error: data?.message || `Resend returned an error (${res.status}).` }; }
  return { ok: true, id: data.id };
}

export function emailShell(inner: string): string {
  return `<div style="background:#F4F1EA;padding:32px 16px;font-family:Georgia,'Times New Roman',serif"><div style="max-width:560px;margin:0 auto;background:#ffffff;border-top:4px solid #0F2847;padding:36px 32px;color:#14233A;font-size:16px;line-height:1.7">${inner}<p style="margin:32px 0 0;font-size:13px;color:#5B6B82">${escapeHtml(site.name)} · ${escapeHtml(site.bookTitle)}</p></div></div>`;
}
