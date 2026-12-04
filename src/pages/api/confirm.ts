import type { APIRoute } from 'astro';
import { db, ensureSchema } from '../../lib/db';
import { addResendContact, sendEmail, siteUrl, emailShell, escapeHtml } from '../../lib/mail';
import { site } from '../../site.config';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const token = new URL(request.url).searchParams.get('token') || '';
  const go = (type: string) => Response.redirect(new URL(`/thanks?type=${type}`, request.url).href, 303);
  if (!/^[a-f0-9]{64}$/.test(token)) return go('invalid');

  await ensureSchema();
  const sub = await db().prepare('SELECT email, first_name, confirmed FROM subscribers WHERE token=?').bind(token).first<{ email: string; first_name: string; confirmed: number }>();
  if (!sub) return go('invalid');
  if (sub.confirmed) return go('confirmed');

  await db().prepare('UPDATE subscribers SET confirmed=1, confirmed_at=? WHERE token=?').bind(new Date().toISOString(), token).run();
  await addResendContact(sub.email, sub.first_name);
  const base = siteUrl(request);
  await sendEmail({
    to: sub.email,
    subject: `Your free chapter — ${site.bookTitle}`,
    html: emailShell(`<p>Welcome${sub.first_name ? ', ' + escapeHtml(sub.first_name) : ''}.</p><p>Here are your free resources:</p><p><a href="${base}${site.chapterOnePdf}" style="color:#0F2847">Download Chapter 1 of ${escapeHtml(site.bookTitle)}</a><br><a href="${base}${site.studySheetPdf}" style="color:#0F2847">Download the Mat Reflections Study Sheet</a></p><p>You’ll also receive new Mat Notes articles by email. Reply any time—Jeremy reads every message.</p>`),
    replyTo: site.replyTo,
  });
  return go('confirmed');
};
