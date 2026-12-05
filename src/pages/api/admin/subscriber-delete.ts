import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { ensureSchema, db } from '../../../lib/db';
import { unsubscribeResendContact } from '../../../lib/mail';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const email = String((await request.formData()).get('email') || '').trim().toLowerCase();
  if (email) {
    await ensureSchema();
    await db().prepare('DELETE FROM subscribers WHERE email = ?').bind(email).run();
    await unsubscribeResendContact(email).catch(() => false);
  }
  return new Response(null, { status: 303, headers: { Location: '/admin?tab=subscribers&removed=1' } });
};
