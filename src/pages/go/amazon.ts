import type { APIRoute } from 'astro';
import { site } from '../../site.config';
import { ensureSchema, db } from '../../lib/db';

export const prerender = false;

const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python|headless|monitor|scan/i;

// Counts the click, then sends the visitor to Amazon. Only the time and which page the button was on are saved.
export const GET: APIRoute = async ({ request, url }) => {
  const go = () => new Response(null, { status: 302, headers: { Location: site.amazonUrl, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  try {
    const ua = request.headers.get('user-agent') || '';
    if (!ua || BOTS.test(ua)) return go();
    const source = (url.searchParams.get('from') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
    await ensureSchema();
    await db().prepare('INSERT INTO clicks (target, source, created_at) VALUES (?,?,?)').bind('amazon', source, new Date().toISOString()).run();
  } catch (e) {
    console.error('[click] could not record', e);
  }
  return go();
};
