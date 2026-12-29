import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

export function emitAssetsModule(): void {
	const tablerCss = readFileSync('node_modules/@tabler/core/dist/css/tabler.min.css', 'utf8');
	const tablerJs = readFileSync('node_modules/@tabler/core/dist/js/tabler.min.js', 'utf8');
	const htmxJs = readFileSync('node_modules/htmx.org/dist/htmx.min.js', 'utf8');
	const version = createHash('sha256')
		.update(tablerCss)
		.update('\0')
		.update(tablerJs)
		.update('\0')
		.update(htmxJs)
		.digest('hex')
		.slice(0, 10);

	writeFileSync(
		'src/views/assets.generated.ts',
		[
			'// Auto-generated from @tabler/core and htmx.org — do not edit',
			`export const ASSETS_VERSION = ${JSON.stringify(version)};`,
			`export const TABLER_CSS = ${JSON.stringify(tablerCss)};`,
			`export const TABLER_JS = ${JSON.stringify(tablerJs)};`,
			`export const HTMX_JS = ${JSON.stringify(htmxJs)};`,
			''
		].join('\n'),
		'utf8'
	);
}

const assetsOnly = process.argv.includes('--assets-only');
emitAssetsModule();

if (!assetsOnly) {
	await build({
		entryPoints: ['src/entry.bunny.ts'],
		outfile: 'dist/index.js',
		bundle: true,
		format: 'esm',
		target: 'es2022',
		platform: 'neutral',
		conditions: ['deno', 'worker', 'browser', 'import'],
		mainFields: ['browser', 'module', 'main'],
		minify: true,
		sourcemap: false,
		define: {
			'process.env.NODE_ENV': '"production"'
		}
	});
	console.log('Built dist/index.js');
}
