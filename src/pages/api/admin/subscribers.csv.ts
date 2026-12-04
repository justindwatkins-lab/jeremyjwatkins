import type { APIRoute } from 'astro';
import { isAdmin } from '../../../lib/auth';
import { db, ensureSchema } from '../../../lib/db';

export const prerender = false;
const cell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stops spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export const GET: APIRoute = async ({ request }) => {
  if (!(await isAdmin(request))) return new Response('Unauthorized', { status: 401 });
  await ensureSchema();
  const rows = (await db().prepare('SELECT email, first_name, confirmed, source, created_at FROM subscribers ORDER BY created_at').all()).results as any[];
  const csv = ['email,first_name,confirmed,source,signed_up', ...rows.map((r) => [r.email, r.first_name, r.confirmed ? 'yes' : 'no', r.source, r.created_at].map(cell).join(','))].join('\n');
  return new Response(csv, { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="subscribers.csv"' } });
};
