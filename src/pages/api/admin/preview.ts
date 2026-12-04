import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { renderMarkdown } from '../../../lib/markdown';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  return new Response(renderMarkdown(await request.text()), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
