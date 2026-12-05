import type { APIRoute } from 'astro';
import { db, ensureSchema } from '../../lib/db';
import { addResendContact, sendWelcome, siteUrl } from '../../lib/mail';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const token = new URL(request.url).searchParams.get('token') || '';
  const go = (type: string) => Response.redirect(new URL(`/thanks?type=${type}`, request.url).href, 303);
  if (!/^[a-f0-9]{64}$/.test(token)) return go('invalid');

  await ensureSchema();
  const sub = await db().prepare('SELECT email, first_name, source, confirmed FROM subscribers WHERE token=?').bind(token).first<{ email: string; first_name: string; source: string; confirmed: number }>();
  if (!sub) return go('invalid');
  if (sub.confirmed) return go('confirmed');

  const now = new Date().toISOString();
  await db().prepare('UPDATE subscribers SET confirmed=1, confirmed_at=?, last_email_at=? WHERE token=?').bind(now, now, token).run();
  await addResendContact(sub.email, sub.first_name);
  const withChapter = !(sub.source || '').includes('newsletter');
  await sendWelcome({ to: sub.email, firstName: sub.first_name, withChapter, base: siteUrl(request) });
  return go(withChapter ? 'confirmed' : 'subscribed');
};
