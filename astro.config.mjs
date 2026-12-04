// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  adapter: cloudflare({ imageService: 'passthrough' }),
  // The site uses its own simple login for the blog editor, so Astro's KV session store is not needed.
  session: false,
  build: { format: 'file' },
});
