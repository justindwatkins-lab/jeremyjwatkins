import type { APIRoute } from 'astro';
import { db, ensureSchema } from '../../lib/db';
import { sameOrigin } from '../../lib/auth';
import { mailConfigured, sendEmail, siteUrl, emailShell, escapeHtml } from '../../lib/mail';
import { site } from '../../site.config';

export const prerender = false;
const json = (o: object, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  const wantsJson = (request.headers.get('accept') || '').includes('json');
  const reply = (ok: boolean, message: string, type = 'subscribe', status = 200) =>
    wantsJson ? json({ ok, message }, ok ? 200 : status) : Response.redirect(new URL(ok ? `/thanks?type=${type}` : '/', request.url).href, 303);

  if (!sameOrigin(request)) return reply(false, 'Request blocked.', 'x', 403);
  const form = await request.formData();
  if (String(form.get('website') || '').trim()) return reply(true, 'Thank you!'); // honeypot: pretend success to bots

  const email = String(form.get('email') || '').trim().toLowerCase();
  const first = String(form.get('first_name') || '').trim().slice(0, 80);
  const source = String(form.get('source') || '').slice(0, 40);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply(false, 'Please enter a valid email address.', 'x', 400);

  await ensureSchema();
  const existing = await db().prepare('SELECT token, confirmed FROM subscribers WHERE email=?').bind(email).first<{ token: string; confirmed: number }>();
  if (existing?.confirmed) return reply(true, 'You’re already on the list—thank you!', 'confirmed');

  const token = existing?.token ?? crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '');
  if (!existing) {
    await db().prepare('INSERT INTO subscribers (email, first_name, token, confirmed, source, created_at) VALUES (?,?,?,0,?,?)')
      .bind(email, first, token, source, new Date().toISOString()).run();
  }

  if (!mailConfigured()) {
    return reply(true, 'Thanks! Your signup has been saved. (Email sending is not switched on yet, so the confirmation email was not sent.)');
  }
  const link = `${siteUrl(request)}/api/confirm?token=${token}`;
  const sent = await sendEmail({
    to: email,
    subject: `Please confirm your email — ${site.name}`,
    html: emailShell(`<p>Hello${first ? ' ' + escapeHtml(first) : ''},</p><p>Thank you for your interest in <em>${escapeHtml(site.bookTitle)}</em>. Please confirm your email address to receive Chapter 1 and the printable Mat Reflections Study Sheet.</p><p style="margin:28px 0"><a href="${link}" style="background:#0F2847;color:#ffffff;padding:14px 28px;text-decoration:none;font-family:Arial,sans-serif;font-size:13px;letter-spacing:.12em;text-transform:uppercase">Confirm my email</a></p><p style="font-size:14px;color:#5B6B82">If you didn’t request this, you can safely ignore this message.</p>`),
    replyTo: site.replyTo,
  });
  return sent ? reply(true, 'Almost there—please check your email and click the confirmation link.') : reply(false, 'We couldn’t send the confirmation email. Please try again later.', 'x', 502);
};
