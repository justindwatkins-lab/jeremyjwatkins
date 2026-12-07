import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { ensureSchema, db } from '../../../lib/db';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const f = await request.formData();
  const ids = [...f.getAll('id'), ...f.getAll('one')].map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0).slice(0, 200);
  if (ids.length) {
    await ensureSchema();
    const d = db();
    await d.batch(ids.map((id) => d.prepare('DELETE FROM messages WHERE id = ?').bind(id)));
  }
  return new Response(null, { status: 303, headers: { Location: `/admin?tab=messages&removed=${ids.length || 0}` } });
};
