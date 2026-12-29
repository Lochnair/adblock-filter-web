import type { MiddlewareHandler } from 'hono';
import { getAuth } from '@hono/oidc-auth';
import { eq } from 'drizzle-orm';
import { getDB } from '../db/client';
import { apiKeys } from '../db/schema';
import { isDevBypassAuth } from './oidc';

const LAST_USED_THROTTLE_MS = 5 * 60 * 1000;

export async function hashApiKey(key: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
	return Array.from(new Uint8Array(buf))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export function generateApiKey(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	const hex = Array.from(bytes)
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
	return `hrz_${hex}`;
}

/**
 * Authenticates /rpz* and /filter* requests.
 * - Accepts ?token=<api_key> for Unbound / AdGuard Home (no custom headers needed).
 * - Falls back to an active OIDC session cookie when ?token= is omitted (browser preview).
 */
export function tokenOrOidcAuthMiddleware(): MiddlewareHandler {
	return async (c, next) => {
		if (isDevBypassAuth()) {
			return next();
		}

		const token = c.req.query('token');
		if (token) {
			const db = getDB();
			const hash = await hashApiKey(token);
			const [key] = await db
				.select({ id: apiKeys.id, lastUsedAt: apiKeys.lastUsedAt })
				.from(apiKeys)
				.where(eq(apiKeys.keyHash, hash));

			if (!key) {
				return c.text('Unauthorized', 401, { 'Cache-Control': 'no-store' });
			}

			const now = Date.now();
			if (!key.lastUsedAt || now - key.lastUsedAt > LAST_USED_THROTTLE_MS) {
				await db.update(apiKeys).set({ lastUsedAt: now }).where(eq(apiKeys.id, key.id));
			}

			return next();
		}

		// Fallback to OIDC session cookie for logged-in browser preview
		try {
			const auth = await getAuth(c);
			if (auth) {
				return next();
			}
		} catch {
			// Fall through to 401
		}

		return c.text('Unauthorized', 401, {
			'WWW-Authenticate': 'Bearer realm="horizon"',
			'Cache-Control': 'no-store'
		});
	};
}
