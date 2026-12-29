import { createClient } from '@libsql/client/web';
import { drizzle } from 'drizzle-orm/libsql/web';
import { getEnv, requireEnv } from '../env';
import * as schema from './schema';

function createDb(url: string, authToken?: string) {
	const client = createClient({
		url,
		authToken: authToken || undefined
	});
	return drizzle(client, { schema });
}

export type AppDB = ReturnType<typeof createDb>;

let cachedDb: AppDB | null = null;
let cachedUrl: string | null = null;

export function getDB(): AppDB {
	const url = requireEnv('BUNNY_DATABASE_URL');
	const authToken = getEnv('BUNNY_DATABASE_AUTH_TOKEN');

	if (cachedDb && cachedUrl === url) {
		return cachedDb;
	}

	cachedDb = createDb(url, authToken);
	cachedUrl = url;
	return cachedDb;
}
