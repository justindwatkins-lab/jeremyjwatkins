import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { deletePost } from '../../../lib/db';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const id = Number((await request.formData()).get('id') || 0);
  if (id) await deletePost(id);
  return new Response(null, { status: 303, headers: { Location: '/admin?deleted=1' } });
};
