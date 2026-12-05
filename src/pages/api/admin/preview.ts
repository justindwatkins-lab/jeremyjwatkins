import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { renderMarkdown } from '../../../lib/markdown';
import { renderNewsletterHtml } from '../../../lib/email-render';

export const prerender = false;

export const POST: APIRoute = async ({ request, url }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  const text = await request.text();
  const html = url.searchParams.get('mode') === 'email'
    ? renderNewsletterHtml({ body: text, request, forTest: true }).replace(/^[\s\S]*?<body[^>]*>/, '').replace(/<\/body>[\s\S]*$/, '')
    : renderMarkdown(text);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
