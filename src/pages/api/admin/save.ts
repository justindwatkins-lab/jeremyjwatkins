import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { savePost } from '../../../lib/db';
import { categories } from '../../../site.config';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const f = await request.formData();
  const id = Number(f.get('id') || 0) || undefined;
  const title = String(f.get('title') || '').trim();
  const category = String(f.get('category') || '');
  const back = (q: string) => new Response(null, { status: 303, headers: { Location: `/admin/edit${id ? `?id=${id}&` : '?'}${q}` } });
  if (!title) return back('error=' + encodeURIComponent('Please add a title before saving.'));
  if (!categories.some((c) => c.slug === category)) return back('error=' + encodeURIComponent('Please choose a category.'));

  const newId = await savePost({
    id,
    title: title.slice(0, 160),
    category,
    excerpt: String(f.get('excerpt') || '').trim().slice(0, 320),
    body: String(f.get('body') || ''),
    status: f.get('intent') === 'publish' ? 'published' : 'draft',
    publishedDate: String(f.get('published_date') || ''),
  });
  return new Response(null, { status: 303, headers: { Location: `/admin/edit?id=${newId}&saved=1` } });
};
