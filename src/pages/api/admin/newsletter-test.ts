import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { getNewsletter } from '../../../lib/db';
import { sendEmail, mailConfigured } from '../../../lib/mail';
import { renderNewsletterHtml } from '../../../lib/email-render';
import { site } from '../../../site.config';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const f = await request.formData();
  const id = Number(f.get('id') || 0);
  const to = String(f.get('test_to') || '').trim() || site.replyTo;
  const go = (q: string) => new Response(null, { status: 303, headers: { Location: `/admin/newsletter?id=${id}&${q}` } });
  const nl = id ? await getNewsletter(id) : null;
  if (!nl) return new Response(null, { status: 303, headers: { Location: '/admin?tab=newsletters' } });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return go('error=' + encodeURIComponent('Please enter a valid email address for the test.'));
  if (!mailConfigured()) return go('error=' + encodeURIComponent('Email sending isn’t set up yet (no Resend key).'));
  const html = renderNewsletterHtml({ body: nl.body, previewText: nl.preview_text, request, forTest: true });
  const ok = await sendEmail({ to, subject: `[TEST] ${nl.subject}`, html, replyTo: site.replyTo });
  return go(ok ? 'note=' + encodeURIComponent(`Test sent to ${to}. It can take a minute to arrive.`) : 'error=' + encodeURIComponent('The test email could not be sent. Check the Resend key and that your domain is verified.'));
};
