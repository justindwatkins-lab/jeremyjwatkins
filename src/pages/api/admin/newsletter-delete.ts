import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { deleteNewsletter } from '../../../lib/db';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const id = Number((await request.formData()).get('id') || 0);
  if (id) await deleteNewsletter(id);
  return new Response(null, { status: 303, headers: { Location: '/admin?tab=newsletters&deleted=1' } });
};
