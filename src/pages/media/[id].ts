import type { APIRoute } from 'astro';
import { getImage } from '../../lib/db';

export const prerender = false;

export const GET: APIRoute = async ({ params }) => {
  const id = params.id || '';
  if (!/^[a-f0-9]{20}$/.test(id)) return new Response('Not found', { status: 404 });
  const img = await getImage(id);
  if (!img) return new Response('Not found', { status: 404 });
  return new Response(img.bytes, { headers: { 'Content-Type': img.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } });
};
