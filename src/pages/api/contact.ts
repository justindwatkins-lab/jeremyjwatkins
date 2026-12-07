import type { APIRoute } from 'astro';
import { db, ensureSchema } from '../../lib/db';
import { sameOrigin } from '../../lib/auth';
import { sendEmail, escapeHtml, emailShell } from '../../lib/mail';
import { site } from '../../site.config';

export const prerender = false;
const json = (o: object, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  const wantsJson = (request.headers.get('accept') || '').includes('json');
  const reply = (ok: boolean, message: string, status = 200) =>
    wantsJson ? json({ ok, message }, ok ? 200 : status) : Response.redirect(new URL(ok ? '/thanks?type=contact' : '/contact', request.url).href, 303);

  if (!sameOrigin(request)) return reply(false, 'Request blocked.', 403);
  const f = await request.formData();
  if (String(f.get('website') || '').trim()) return reply(true, 'Thank you!');

  const name = String(f.get('name') || '').trim().slice(0, 120);
  const email = String(f.get('email') || '').trim().slice(0, 254);
  const topic = String(f.get('topic') || 'Other').trim().slice(0, 80);
  const organization = String(f.get('organization') || '').trim().slice(0, 160);
  const quantity = String(f.get('quantity') || '').trim().slice(0, 40);
  const message = String(f.get('message') || '').trim().slice(0, 5000);
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(false, 'Please fill in your name, a valid email, and a message.', 400);

  // Quietly drop obvious SEO / link-building spam (the sender sees the normal thank-you).
  const spamWords = /\bSEO\b|backlink|link[- ]?building|guest post|first page of google|google rank|rank(ing)? (your|higher)|digital marketing|website traffic|search engine optimi/i;
  const links = (message.match(/https?:\/\/|www\./gi) || []).length;
  if (spamWords.test(`${name} ${organization} ${message}`) || links >= 3) return reply(true, 'Thank you—your message has been sent. Jeremy reads every note personally.');

  await ensureSchema();
  await db().prepare('INSERT INTO messages (name,email,topic,organization,quantity,message,created_at) VALUES (?,?,?,?,?,?,?)')
    .bind(name, email, topic, organization, quantity, message, new Date().toISOString()).run();

  await sendEmail({
    to: site.contactEmail,
    replyTo: email,
    subject: `[Website] ${topic} — ${name}`,
    html: emailShell(`<p><b>${escapeHtml(topic)}</b></p><p>From: ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;${organization ? '<br>Organization: ' + escapeHtml(organization) : ''}${quantity ? '<br>Estimated quantity: <b>' + escapeHtml(quantity) + '</b>' : ''}</p><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`),
  });
  return reply(true, 'Thank you—your message has been sent. Jeremy reads every note personally.');
};
