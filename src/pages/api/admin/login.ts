import type { APIRoute } from 'astro';
import { passwordOk, sessionCookie, sameOrigin } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return new Response('Blocked', { status: 403 });
  const form = await request.formData();
  if (await passwordOk(String(form.get('password') || ''))) {
    return new Response(null, { status: 303, headers: { Location: '/admin', 'Set-Cookie': await sessionCookie() } });
  }
  await new Promise((r) => setTimeout(r, 600)); // small delay slows down password guessing
  return new Response(null, { status: 303, headers: { Location: '/admin?error=1' } });
};
