import { Hono } from 'hono';
import { processOAuthCallback, revokeSession } from '@hono/oidc-auth';
import {
	createOidcInitMiddleware,
	isDevBypassAuth,
	requireOidcApiAuth,
	requireOidcHtmxAuth,
	requireOidcPageAuth
} from './auth/oidc';
import { tokenOrOidcAuthMiddleware } from './auth/token';
import { createApiRoutes } from './routes/api';
import { registerFilterRoutes } from './routes/filter';
import { registerModalRoutes } from './routes/modals';
import { registerRpzRoutes } from './routes/rpz';
import { registerUiRoutes } from './routes/ui';
import { HTMX_JS, TABLER_CSS, TABLER_JS } from './views/assets.generated';
import { CLIENT_JS } from './views/client-js';

const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';

export function createApp(): Hono {
	const app = new Hono();

	// Self-hosted static assets served directly from the single-file Edge Script bundle
	app.get('/assets/tabler.min.css', (c) =>
		c.body(TABLER_CSS, 200, {
			'Content-Type': 'text/css; charset=utf-8',
			'Cache-Control': IMMUTABLE_CACHE
		})
	);
	app.get('/assets/tabler.min.js', (c) =>
		c.body(TABLER_JS, 200, {
			'Content-Type': 'application/javascript; charset=utf-8',
			'Cache-Control': IMMUTABLE_CACHE
		})
	);
	app.get('/assets/htmx.min.js', (c) =>
		c.body(HTMX_JS, 200, {
			'Content-Type': 'application/javascript; charset=utf-8',
			'Cache-Control': IMMUTABLE_CACHE
		})
	);
	app.get('/assets/app.js', (c) =>
		c.body(CLIENT_JS, 200, {
			'Content-Type': 'application/javascript; charset=utf-8',
			'Cache-Control': 'public, max-age=300'
		})
	);

	// Initialize OIDC config explicitly from env on all dynamic routes
	app.use('*', createOidcInitMiddleware());

	// OIDC callback & logout
	app.get('/callback', async (c) => {
		if (isDevBypassAuth()) return c.redirect('/');
		c.header('Cache-Control', 'no-store');
		return processOAuthCallback(c);
	});

	app.get('/logout', async (c) => {
		if (!isDevBypassAuth()) {
			await revokeSession(c);
		}
		c.header('Cache-Control', 'no-store');
		return c.redirect('/');
	});

	// Machine / DNS endpoints: ?token= API key auth (with OIDC cookie fallback for browser preview)
	app.use('/filter.txt', tokenOrOidcAuthMiddleware());
	app.use('/filter/*', tokenOrOidcAuthMiddleware());
	app.use('/rpz.zone', tokenOrOidcAuthMiddleware());
	app.use('/rpz/*', tokenOrOidcAuthMiddleware());

	registerFilterRoutes(app);
	registerRpzRoutes(app);

	// Admin UI & API: Kanidm OIDC required
	app.use('/api/*', requireOidcApiAuth());
	app.route('/api', createApiRoutes());

	app.use('/ui/*', requireOidcHtmxAuth());
	app.use('/', requireOidcPageAuth());
	registerUiRoutes(app);
	registerModalRoutes(app);

	return app;
}

export const app = createApp();
