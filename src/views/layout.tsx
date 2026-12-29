import type { Child } from 'hono/jsx';
import { raw } from 'hono/html';
import { ASSETS_VERSION } from './assets.generated';
import { IconLogout, IconMoon, IconSun } from './components/Icons';

interface LayoutProps {
	title?: string;
	children: Child;
}

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('theme')||'light';document.documentElement.setAttribute('data-bs-theme',t);}catch(e){}})();`;

const APP_STYLES = `
.drag-src { opacity: 0.4; }
.drag-over { outline: 2px solid var(--tblr-primary); outline-offset: -2px; }
html[data-bs-theme="dark"] .icon-theme-moon { display: none; }
html:not([data-bs-theme="dark"]) .icon-theme-sun { display: none; }
`;

export function Layout({ title = 'Horizon', children }: LayoutProps) {
	return (
		<html lang="en" data-bs-theme="light">
			<head>
				<meta charset="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<title>{title}</title>
				<script>{raw(THEME_INIT_SCRIPT)}</script>
				<link rel="stylesheet" href={`/assets/tabler.min.css?v=${ASSETS_VERSION}`} />
				<style>{raw(APP_STYLES)}</style>
				<script src={`/assets/tabler.min.js?v=${ASSETS_VERSION}`} defer></script>
				<script src={`/assets/htmx.min.js?v=${ASSETS_VERSION}`} defer></script>
				<script src={`/assets/app.js?v=${ASSETS_VERSION}`} defer></script>
			</head>
			<body>
				<div class="page">
					<header class="navbar navbar-expand-md d-print-none">
						<div class="container-xl">
							<a href="/" class="navbar-brand navbar-brand-autodark">
								Horizon
							</a>
							<div class="navbar-nav flex-row order-md-last align-items-center gap-2">
								<button
									type="button"
									id="theme-toggle"
									class="btn btn-icon btn-ghost-secondary"
									aria-label="Toggle dark mode"
									title="Toggle dark mode"
								>
									<IconSun size={18} class="icon-theme-sun" />
									<IconMoon size={18} class="icon-theme-moon" />
								</button>
								<a href="/logout" class="btn btn-ghost-secondary btn-sm">
									<IconLogout size={16} />
									Sign out
								</a>
							</div>
						</div>
					</header>
					<div class="page-wrapper">
						<div class="page-body">
							<div class="container-xl">{children}</div>
						</div>
					</div>
				</div>

				<div id="modal-shell" class="modal modal-blur fade" tabindex={-1} aria-hidden="true">
					<div
						id="modal-dialog-target"
						class="modal-dialog modal-dialog-centered"
						role="document"
					></div>
				</div>
			</body>
		</html>
	);
}
