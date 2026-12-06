import { serve } from '@hono/node-server';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });
// The Angular dev server proxies /api here, so auth must see the app's public origin.
process.env['BETTER_AUTH_URL'] = process.env['WEB_ORIGIN'] ?? 'http://localhost:4200';

const missing = ['DATABASE_URL', 'BETTER_AUTH_SECRET'].filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing ${missing.join(', ')} in .env.local. Run \`vercel env pull .env.local\`.`);
  process.exit(1);
}

const { app } = await import('../api/_lib/app.js');
const port = 3001;
serve({ fetch: app.fetch, port }, () => console.log(`API ready on http://localhost:${port}`));
