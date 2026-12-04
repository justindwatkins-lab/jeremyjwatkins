import type { APIRoute } from 'astro';
import { listPublished } from '../lib/db';
import { site } from '../site.config';
import { siteUrl, escapeHtml } from '../lib/mail';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const base = siteUrl(request);
  const posts = await listPublished(undefined, 30);
  const items = posts.map((p) => `<item><title>${escapeHtml(p.title)}</title><link>${base}/articles/${p.slug}</link><guid>${base}/articles/${p.slug}</guid><pubDate>${new Date(p.published_at ?? p.created_at).toUTCString()}</pubDate><description>${escapeHtml(p.excerpt)}</description></item>`).join('');
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escapeHtml(site.name)} — Mat Notes</title><link>${base}</link><description>${escapeHtml(site.tagline)}</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
