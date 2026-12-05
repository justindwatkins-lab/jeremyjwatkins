import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { getNewsletter, claimNewsletter, finishNewsletter } from '../../../lib/db';
import { sendBroadcast, mailConfigured } from '../../../lib/mail';
import { renderNewsletterHtml } from '../../../lib/email-render';
import { site } from '../../../site.config';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const id = Number((await request.formData()).get('id') || 0);
  const go = (q: string) => new Response(null, { status: 303, headers: { Location: `/admin/newsletter?id=${id}&${q}` } });
  const nl = id ? await getNewsletter(id) : null;
  if (!nl) return new Response(null, { status: 303, headers: { Location: '/admin?tab=newsletters' } });
  if (!mailConfigured()) return go('error=' + encodeURIComponent('Email sending isn’t set up yet (no Resend key).'));
  if (site.mailingAddress.includes('[')) return go('error=' + encodeURIComponent('Add your mailing address to the site settings before sending.'));
  if (!nl.subject.trim() || !nl.body.trim()) return go('error=' + encodeURIComponent('The subject and body can’t be empty.'));
  if (!(await claimNewsletter(id))) return go('error=' + encodeURIComponent('This newsletter has already been sent (or is being sent).'));
  let result: { ok: boolean; id?: string; error?: string };
  try {
    const html = renderNewsletterHtml({ body: nl.body, previewText: nl.preview_text, request });
    result = await sendBroadcast({ name: nl.subject, subject: nl.subject, html });
  } catch (e) {
    result = { ok: false, error: 'Something went wrong while sending.' };
  }
  await finishNewsletter(id, result.ok, result.id);
  return go(result.ok ? 'note=' + encodeURIComponent('Sent! Your newsletter is on its way to all confirmed subscribers.') : 'error=' + encodeURIComponent(result.error || 'Sending failed. Nothing was sent.'));
};
