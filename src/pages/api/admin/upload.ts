import type { APIRoute } from 'astro';
import { isAdmin, sameOrigin } from '../../../lib/auth';
import { saveImage, MAX_IMAGE_BYTES } from '../../../lib/db';

export const prerender = false;
const json = (o: object, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request) || !(await isAdmin(request))) return json({ error: 'Please sign in again.' }, 401);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return json({ error: 'That picture is too large. Please try a smaller one.' }, 413);
  // Only real JPEG files are accepted (the editor converts pictures to JPEG before uploading).
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) return json({ error: 'Unsupported picture type.' }, 415);
  const id = await saveImage(bytes);
  return json({ url: `/media/${id}` });
};
