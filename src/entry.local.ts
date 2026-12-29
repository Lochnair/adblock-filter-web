import 'dotenv/config';
import { serve } from '@hono/node-server';
import { app } from './app';
import { getEnv } from './env';

const port = Number(getEnv('PORT') ?? 3000);

serve({ fetch: app.fetch, port }, (info) => {
	console.log(`horizon listening on http://localhost:${info.port}`);
});
