import { Hono } from 'hono';
import { getDB } from '../db/client';
import { generateFilter } from '../domain/adblock';
import { getSetRecordsAndSerial, getSiteRecordsAndSerial } from '../domain/queries';

const TEXT_HEADERS = {
	'Content-Type': 'text/plain; charset=utf-8',
	'Cache-Control': 'no-store'
} as const;

export function registerFilterRoutes(app: Hono): void {
	app.get('/filter.txt', async (c) => {
		const db = getDB();
		const res = await getSetRecordsAndSerial(db, 'default');
		if (!res) return c.text('record set not found', 404, TEXT_HEADERS);
		return c.text(generateFilter(res.records), 200, TEXT_HEADERS);
	});

	app.get('/filter/site/:filename', async (c) => {
		const filename = c.req.param('filename');
		if (!filename.endsWith('.txt')) {
			return c.text('not found', 404, TEXT_HEADERS);
		}
		const slug = filename.slice(0, -4);
		const db = getDB();
		const res = await getSiteRecordsAndSerial(db, slug);
		if (!res) return c.text('site not found', 404, TEXT_HEADERS);
		return c.text(generateFilter(res.records), 200, TEXT_HEADERS);
	});

	app.get('/filter/:filename', async (c) => {
		const filename = c.req.param('filename');
		if (!filename.endsWith('.txt')) {
			return c.text('not found', 404, TEXT_HEADERS);
		}
		const slug = filename.slice(0, -4);
		const db = getDB();
		const res = await getSetRecordsAndSerial(db, slug);
		if (!res) return c.text('record set not found', 404, TEXT_HEADERS);
		return c.text(generateFilter(res.records), 200, TEXT_HEADERS);
	});
}
