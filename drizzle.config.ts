import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
	out: './drizzle/migrations',
	schema: './src/db/schema.ts',
	dialect: 'turso',
	dbCredentials: {
		url: process.env.BUNNY_DATABASE_URL!,
		authToken: process.env.BUNNY_DATABASE_AUTH_TOKEN
	}
});
