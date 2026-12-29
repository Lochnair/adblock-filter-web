import { Hono } from 'hono';
import { getDB } from '../db/client';
import { getSetRecordsAndSerial, getSiteRecordsAndSerial } from '../domain/queries';
import { generateRpz } from '../domain/rpz';

const ZONE_HEADERS = {
	'Content-Type': 'text/plain; charset=utf-8',
	'Cache-Control': 'no-store'
} as const;

export function registerRpzRoutes(app: Hono): void {
	app.get('/rpz.zone', async (c) => {
		const db = getDB();
		const res = await getSetRecordsAndSerial(db, 'default');
		if (!res) return c.text('record set not found', 404, ZONE_HEADERS);
		return c.text(generateRpz(res.records, res.serial), 200, ZONE_HEADERS);
	});

	app.get('/rpz/site/:filename', async (c) => {
		const filename = c.req.param('filename');
		if (!filename.endsWith('.zone')) {
			return c.text('not found', 404, ZONE_HEADERS);
		}
		const slug = filename.slice(0, -5);
		const db = getDB();
		const res = await getSiteRecordsAndSerial(db, slug);
		if (!res) return c.text('site not found', 404, ZONE_HEADERS);
		return c.text(generateRpz(res.records, res.serial), 200, ZONE_HEADERS);
	});

	app.get('/rpz/:filename', async (c) => {
		const filename = c.req.param('filename');
		if (!filename.endsWith('.zone')) {
			return c.text('not found', 404, ZONE_HEADERS);
		}
		const slug = filename.slice(0, -5);
		const db = getDB();
		const res = await getSetRecordsAndSerial(db, slug);
		if (!res) return c.text('record set not found', 404, ZONE_HEADERS);
		return c.text(generateRpz(res.records, res.serial), 200, ZONE_HEADERS);
	});
}
