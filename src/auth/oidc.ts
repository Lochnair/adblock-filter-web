import type { MiddlewareHandler } from 'hono';
import {
	getAuth,
	initOidcAuthMiddleware,
	oidcAuthMiddleware,
	type OidcAuthEnv
} from '@hono/oidc-auth';
import { getEnv } from '../env';

export function isDevBypassAuth(): boolean {
	return getEnv('DEV_BYPASS_AUTH') === 'true' && getEnv('NODE_ENV') !== 'production';
}

export function buildOidcConfig(): Partial<OidcAuthEnv> {
	const config: Partial<OidcAuthEnv> = {
		OIDC_ISSUER: getEnv('OIDC_ISSUER'),
		OIDC_CLIENT_ID: getEnv('OIDC_CLIENT_ID'),
		OIDC_CLIENT_SECRET: getEnv('OIDC_CLIENT_SECRET'),
		OIDC_REDIRECT_URI: getEnv('OIDC_REDIRECT_URI'),
		OIDC_AUTH_SECRET: getEnv('OIDC_AUTH_SECRET'),
		OIDC_SCOPES: getEnv('OIDC_SCOPES') ?? 'openid'
	};
	const cookieSecure = getEnv('OIDC_COOKIE_SECURE');
	if (cookieSecure === 'true' || cookieSecure === 'false') {
		config.OIDC_COOKIE_SECURE = cookieSecure;
	}
	return config;
}

export function isOidcConfigured(): boolean {
	return Boolean(
		getEnv('OIDC_ISSUER') &&
		getEnv('OIDC_CLIENT_ID') &&
		getEnv('OIDC_CLIENT_SECRET') &&
		getEnv('OIDC_AUTH_SECRET')
	);
}

export function createOidcInitMiddleware(): MiddlewareHandler {
	let cachedInit: MiddlewareHandler | null = null;
	return async (c, next) => {
		if (isDevBypassAuth() || !isOidcConfigured()) {
			return next();
		}
		if (!cachedInit) {
			cachedInit = initOidcAuthMiddleware(buildOidcConfig());
		}
		return cachedInit(c, next);
	};
}

/** Protects browser pages (redirects to Kanidm OIDC login when unauthenticated). */
export function requireOidcPageAuth(): MiddlewareHandler {
	const middleware = oidcAuthMiddleware();
	return async (c, next) => {
		if (isDevBypassAuth()) {
			return next();
		}
		return middleware(c, next);
	};
}

/** Protects JSON API routes (returns 401 rather than 302 redirect or 500 on malformed cookie). */
export function requireOidcApiAuth(): MiddlewareHandler {
	return async (c, next) => {
		if (isDevBypassAuth()) {
			return next();
		}
		try {
			const auth = await getAuth(c);
			if (auth) {
				return next();
			}
		} catch {
			// Treat malformed or rotated session cookies as unauthenticated
		}
		return c.text('Unauthorized', 401, { 'Cache-Control': 'no-store' });
	};
}

/** Protects HTMX fragment routes (instructs HTMX to redirect to / on expired or invalid session). */
export function requireOidcHtmxAuth(): MiddlewareHandler {
	return async (c, next) => {
		if (isDevBypassAuth()) {
			return next();
		}
		try {
			const auth = await getAuth(c);
			if (auth) {
				return next();
			}
		} catch {
			// Treat malformed or rotated session cookies as unauthenticated
		}
		return c.body(null, 401, {
			'HX-Redirect': '/',
			'Cache-Control': 'no-store'
		});
	};
}
