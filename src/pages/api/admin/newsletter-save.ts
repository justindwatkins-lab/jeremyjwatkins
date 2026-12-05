import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { saveNewsletter, getNewsletter } from '../../../lib/db';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const f = await request.formData();
  const id = Number(f.get('id') || 0) || undefined;
  const go = (q: string, nid = id) => new Response(null, { status: 303, headers: { Location: `/admin/newsletter${nid ? `?id=${nid}&` : '?'}${q}` } });
  if (id) { const ex = await getNewsletter(id); if (!ex || ex.status !== 'draft') return go('error=' + encodeURIComponent('This newsletter can no longer be edited.')); }
  const subject = String(f.get('subject') || '').trim().slice(0, 150);
  if (!subject) return go('error=' + encodeURIComponent('Please add a subject line.'));
  const nid = await saveNewsletter({ id, subject, preview_text: String(f.get('preview_text') || '').trim().slice(0, 160), body: String(f.get('body') || '') });
  return go('note=' + encodeURIComponent('Draft saved.'), nid);
};
