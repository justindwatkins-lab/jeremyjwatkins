import { env } from 'cloudflare:workers';

export type Post = {
  id: number;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  body: string;
  status: 'draft' | 'published';
  published_at: string | null;
  read_override: number | null;
  created_at: string;
  updated_at: string;
};

export function db(): D1Database {
  return (env as any).DB as D1Database;
}

let ready: Promise<void> | null = null;

/** Creates the tables the first time the site runs, and adds the four sample articles once. */
export function ensureSchema(): Promise<void> {
  if (!ready) ready = setup().catch((e) => { ready = null; throw e; });
  return ready;
}

async function setup() {
  const d = db();
  await d.batch([
    d.prepare(`CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL, excerpt TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', published_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, read_override INTEGER)`),
    d.prepare(`CREATE TABLE IF NOT EXISTS subscribers (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, first_name TEXT NOT NULL DEFAULT '', token TEXT NOT NULL, confirmed INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, confirmed_at TEXT)`),
    d.prepare(`CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL, topic TEXT NOT NULL, organization TEXT NOT NULL DEFAULT '', message TEXT NOT NULL, created_at TEXT NOT NULL)`),
    d.prepare(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`),
  ]);

  const seeded = await d.prepare(`SELECT value FROM meta WHERE key = 'seeded'`).first();
  if (!seeded) {
    const now = new Date();
    const samples = [
      ['sheltering-vs-shielding-why-isolation-isnt-wisdom', "Sheltering vs. Shielding: Why Isolation Isn't Wisdom", 'kihon', 'Pulling back from the culture may feel safe, but Scripture calls believers to stand trained and ready rather than hiding behind walls.', 4],
      ['spotting-the-hidden-premise-before-you-answer', 'Spotting the Hidden Premise Before You Answer', 'kata', 'Most cultural debates are lost before the first reply because we accept an unbiblical assumption baked into the question.', 4],
      ['dinner-table-apologetics-training-kids-without-lecturing', 'Dinner-Table Apologetics: Training Kids Without Lecturing', 'kumite', 'Simple habits parents can use during everyday meals and car rides to help teenagers recognize folly and love biblical truth.', 5],
      ['why-black-belts-still-drill-white-belt-fundamentals', 'Why Black Belts Still Drill White Belt Fundamentals', 'on-the-mat', 'Lessons from fifteen years of coaching Taekwondo, Judo, and Jiu-Jitsu on why mastery—and character—depend on refining the basics.', 4],
    ];
    const stmts = samples.map(([slug, title, cat, excerpt, mins], i) => {
      const when = new Date(now.getTime() - i * 86400000 * 7).toISOString();
      const body = `${excerpt}\n\n*This is a sample article. Jeremy will replace it with the full post (400–700 words) from the Admin area.*`;
      return d.prepare(`INSERT OR IGNORE INTO posts (slug,title,category,excerpt,body,status,published_at,created_at,updated_at,read_override) VALUES (?,?,?,?,?,'published',?,?,?,?)`).bind(slug, title, cat, excerpt, body, when, when, when, mins);
    });
    stmts.push(d.prepare(`INSERT OR REPLACE INTO meta (key,value) VALUES ('seeded','1')`));
    await d.batch(stmts);
  }
}

export function slugify(s: string): string {
  return s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'post';
}

export function readMinutes(body: string, override?: number | null): number {
  if (override) return override;
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function formatDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Chicago' });
}

export async function listPublished(category?: string, limit = 60): Promise<Post[]> {
  await ensureSchema();
  const q = category
    ? db().prepare(`SELECT * FROM posts WHERE status='published' AND category=? ORDER BY published_at DESC LIMIT ?`).bind(category, limit)
    : db().prepare(`SELECT * FROM posts WHERE status='published' ORDER BY published_at DESC LIMIT ?`).bind(limit);
  return (await q.all<Post>()).results;
}

export async function listAll(): Promise<Post[]> {
  await ensureSchema();
  return (await db().prepare(`SELECT * FROM posts ORDER BY COALESCE(published_at, created_at) DESC`).all<Post>()).results;
}

export async function getBySlug(slug: string): Promise<Post | null> {
  await ensureSchema();
  return (await db().prepare(`SELECT * FROM posts WHERE slug=?`).bind(slug).first<Post>()) ?? null;
}

export async function getById(id: number): Promise<Post | null> {
  await ensureSchema();
  return (await db().prepare(`SELECT * FROM posts WHERE id=?`).bind(id).first<Post>()) ?? null;
}

export type PostInput = { id?: number; title: string; category: string; excerpt: string; body: string; status: 'draft' | 'published'; publishedDate?: string };

/** Creates or updates a post. Returns the saved post id. */
export async function savePost(p: PostInput): Promise<number> {
  await ensureSchema();
  const now = new Date().toISOString();
  const existing = p.id ? await getById(p.id) : null;

  let publishedAt: string | null = existing?.published_at ?? null;
  if (p.status === 'published') {
    if (p.publishedDate && /^\d{4}-\d{2}-\d{2}$/.test(p.publishedDate)) {
      publishedAt = new Date(p.publishedDate + 'T12:00:00Z').toISOString();
    } else if (!publishedAt) publishedAt = now;
  }

  if (existing) {
    await db().prepare(`UPDATE posts SET title=?, category=?, excerpt=?, body=?, status=?, published_at=?, updated_at=?, read_override=NULL WHERE id=?`)
      .bind(p.title, p.category, p.excerpt, p.body, p.status, publishedAt, now, existing.id).run();
    return existing.id;
  }

  // New post: make a unique slug from the title.
  const base = slugify(p.title);
  let slug = base;
  for (let n = 2; await db().prepare(`SELECT 1 FROM posts WHERE slug=?`).bind(slug).first(); n++) slug = `${base}-${n}`;
  const res = await db().prepare(`INSERT INTO posts (slug,title,category,excerpt,body,status,published_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)`)
    .bind(slug, p.title, p.category, p.excerpt, p.body, p.status, publishedAt, now, now).run();
  return Number(res.meta.last_row_id);
}

export async function deletePost(id: number) {
  await ensureSchema();
  await db().prepare(`DELETE FROM posts WHERE id=?`).bind(id).run();
}
