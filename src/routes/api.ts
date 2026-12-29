import { Hono } from 'hono';
import { and, asc, eq, ne, sql } from 'drizzle-orm';
import { getDB } from '../db/client';
import { apiKeys, records, recordSets, sites, siteSets } from '../db/schema';
import { generateApiKey, hashApiKey } from '../auth/token';
import { parseFilterRules } from '../domain/filter-parser';
import { bumpSetUpdatedAt, bumpSiteUpdatedAt, nowUnixSec } from '../domain/queries';
import type { RecordType } from '../domain/record-types';
import { validateRecord } from '../domain/validation';

export function createApiRoutes(): Hono {
	const api = new Hono();

	api.use('*', async (c, next) => {
		await next();
		c.header('Cache-Control', 'no-store');
	});

	// ── Record Sets ──────────────────────────────────────────────────────────
	api.get('/sets', async (c) => {
		const db = getDB();
		const sets = await db
			.select()
			.from(recordSets)
			.orderBy(asc(recordSets.position), asc(recordSets.slug));
		return c.json(sets);
	});

	api.post('/sets', async (c) => {
		const data = (await c.req.json()) as { slug?: string };
		if (!data.slug || !/^[a-z0-9-]+$/i.test(data.slug)) {
			return c.text('invalid slug', 400);
		}
		const db = getDB();
		const [existing] = await db
			.select({ id: recordSets.id })
			.from(recordSets)
			.where(eq(recordSets.slug, data.slug));
		if (existing) {
			return c.text('duplicate slug', 409);
		}
		const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(recordSets);
		await db.insert(recordSets).values({
			slug: data.slug,
			position: Number(count) + 1,
			updatedAt: nowUnixSec()
		});
		return c.body(null, 201);
	});

	api.delete('/sets', async (c) => {
		const data = (await c.req.json()) as { slug?: string };
		if (!data.slug) {
			return c.text('slug required', 400);
		}
		const db = getDB();
		const [set] = await db.select().from(recordSets).where(eq(recordSets.slug, data.slug));
		if (!set) {
			return c.text('not found', 404);
		}
		const referencingSites = await db
			.select({ siteId: siteSets.siteId })
			.from(siteSets)
			.where(eq(siteSets.setId, set.id));

		await db.delete(siteSets).where(eq(siteSets.setId, set.id));
		await db.delete(records).where(eq(records.setId, set.id));
		await db.delete(recordSets).where(eq(recordSets.id, set.id));

		await Promise.all(
			referencingSites.map((s) => bumpSiteUpdatedAt(db, s.siteId, set.updatedAt + 1))
		);

		return c.body(null, 204);
	});

	api.patch('/sets', async (c) => {
		const data = (await c.req.json()) as { slugs?: string[] };
		if (!Array.isArray(data.slugs) || data.slugs.length === 0) {
			return c.text('slugs required', 400);
		}
		const db = getDB();
		await Promise.all(
			data.slugs.map((slug, i) =>
				db
					.update(recordSets)
					.set({ position: i + 1 })
					.where(eq(recordSets.slug, slug))
			)
		);
		return c.body(null, 204);
	});

	// ── DNS Records ──────────────────────────────────────────────────────────
	api.get('/records', async (c) => {
		const db = getDB();
		const slug = c.req.query('set') ?? 'default';
		const [set] = await db
			.select({ id: recordSets.id })
			.from(recordSets)
			.where(eq(recordSets.slug, slug));
		if (!set) {
			return c.json([]);
		}
		const rows = await db.select().from(records).where(eq(records.setId, set.id));
		return c.json(rows);
	});

	api.post('/records', async (c) => {
		const data = (await c.req.json()) as {
			name?: string;
			type?: RecordType;
			value?: string;
			set?: string;
		};
		const error = validateRecord({
			name: data.name as string,
			type: data.type as RecordType,
			value: data.value as string
		});
		if (error) {
			return c.text(error, 400);
		}
		const db = getDB();
		const slug = data.set ?? 'default';
		const [set] = await db
			.select({ id: recordSets.id })
			.from(recordSets)
			.where(eq(recordSets.slug, slug));
		if (!set) {
			return c.text('record set not found', 404);
		}
		const dup = await db
			.select({ id: records.id })
			.from(records)
			.where(
				and(
					eq(records.setId, set.id),
					eq(records.name, data.name as string),
					eq(records.type, data.type as string),
					eq(records.value, data.value as string)
				)
			);
		if (dup.length) {
			return c.text('duplicate record', 409);
		}
		await db.insert(records).values({
			name: data.name as string,
			type: data.type as RecordType,
			value: data.value as string,
			setId: set.id
		});
		await bumpSetUpdatedAt(db, set.id);
		return c.body(null, 201);
	});

	api.put('/records', async (c) => {
		const data = (await c.req.json()) as {
			id?: number;
			name?: string;
			type?: RecordType;
			value?: string;
		};
		if (!data.id) {
			return c.text('missing fields', 400);
		}
		const error = validateRecord({
			name: data.name as string,
			type: data.type as RecordType,
			value: data.value as string
		});
		if (error) {
			return c.text(error, 400);
		}
		const db = getDB();
		const [rec] = await db.select().from(records).where(eq(records.id, data.id));
		if (!rec) {
			return c.text('not found', 404);
		}
		const dup = await db
			.select({ id: records.id })
			.from(records)
			.where(
				and(
					eq(records.setId, rec.setId),
					eq(records.name, data.name as string),
					eq(records.type, data.type as string),
					eq(records.value, data.value as string),
					ne(records.id, data.id)
				)
			);
		if (dup.length) {
			return c.text('duplicate record', 409);
		}
		await db
			.update(records)
			.set({
				name: data.name as string,
				type: data.type as RecordType,
				value: data.value as string
			})
			.where(eq(records.id, data.id));
		await bumpSetUpdatedAt(db, rec.setId);
		return c.body(null, 200);
	});

	api.delete('/records', async (c) => {
		const id = Number(c.req.query('id'));
		if (!id) {
			return c.text('id required', 400);
		}
		const db = getDB();
		const deleted = await db
			.delete(records)
			.where(eq(records.id, id))
			.returning({ id: records.id, setId: records.setId });
		if (deleted.length === 0) {
			return c.text('not found', 404);
		}
		await bumpSetUpdatedAt(db, deleted[0].setId);
		return c.body(null, 204);
	});

	api.post('/records/import', async (c) => {
		const body = (await c.req.json()) as { setSlug?: string; rules?: string };
		if (!body.setSlug || typeof body.rules !== 'string') {
			return c.text('missing fields', 400);
		}

		const db = getDB();
		const [set] = await db.select().from(recordSets).where(eq(recordSets.slug, body.setSlug));
		if (!set) {
			return c.text('record set not found', 404);
		}

		const { records: parsed, skipped: unrecognized } = parseFilterRules(body.rules);
		const existing = await db.select().from(records).where(eq(records.setId, set.id));
		const existingSet = new Set(existing.map((r) => `${r.name}\0${r.type}\0${r.value}`));

		let imported = 0;
		let duplicate = 0;
		let invalid = 0;
		const errors: string[] = [];

		for (const rec of parsed) {
			const err = validateRecord({
				name: rec.name,
				type: rec.type as RecordType,
				value: rec.value
			});
			if (err) {
				invalid++;
				errors.push(`${rec.name} ${rec.type} ${rec.value}: ${err}`);
				continue;
			}

			const key = `${rec.name}\0${rec.type}\0${rec.value}`;
			if (existingSet.has(key)) {
				duplicate++;
				continue;
			}

			await db.insert(records).values({
				name: rec.name,
				type: rec.type as RecordType,
				value: rec.value,
				setId: set.id
			});
			existingSet.add(key);
			imported++;
		}

		if (imported > 0) {
			await bumpSetUpdatedAt(db, set.id);
		}

		return c.json({ imported, duplicate, invalid, unrecognized, errors });
	});

	// ── Sites ────────────────────────────────────────────────────────────────
	api.get('/sites', async (c) => {
		const db = getDB();
		const allSites = await db.select().from(sites).orderBy(asc(sites.position), asc(sites.slug));
		const result = await Promise.all(
			allSites.map(async (site) => {
				const rows = await db
					.select({ slug: recordSets.slug })
					.from(siteSets)
					.innerJoin(recordSets, eq(recordSets.id, siteSets.setId))
					.where(eq(siteSets.siteId, site.id));
				return { ...site, sets: rows.map((r) => r.slug) };
			})
		);
		return c.json(result);
	});

	api.post('/sites', async (c) => {
		const data = (await c.req.json()) as { slug?: string; description?: string };
		if (!data.slug) {
			return c.text('slug required', 400);
		}
		if (!/^[a-z0-9-]+$/i.test(data.slug)) {
			return c.text('invalid slug', 400);
		}
		const db = getDB();
		const [existing] = await db
			.select({ id: sites.id })
			.from(sites)
			.where(eq(sites.slug, data.slug));
		if (existing) {
			return c.text('duplicate slug', 409);
		}
		const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(sites);
		await db.insert(sites).values({
			slug: data.slug,
			description: data.description ?? '',
			position: Number(count) + 1,
			updatedAt: nowUnixSec()
		});
		return c.body(null, 201);
	});

	api.delete('/sites', async (c) => {
		const data = (await c.req.json()) as { slug?: string };
		if (!data.slug) {
			return c.text('slug required', 400);
		}
		const db = getDB();
		const [site] = await db.select().from(sites).where(eq(sites.slug, data.slug));
		if (!site) {
			return c.text('not found', 404);
		}
		await db.delete(siteSets).where(eq(siteSets.siteId, site.id));
		await db.delete(sites).where(eq(sites.id, site.id));
		return c.body(null, 204);
	});

	api.patch('/sites', async (c) => {
		const data = (await c.req.json()) as { slugs?: string[] };
		if (!Array.isArray(data.slugs) || data.slugs.length === 0) {
			return c.text('slugs required', 400);
		}
		const db = getDB();
		await Promise.all(
			data.slugs.map((slug, i) =>
				db
					.update(sites)
					.set({ position: i + 1 })
					.where(eq(sites.slug, slug))
			)
		);
		return c.body(null, 204);
	});

	api.patch('/sites/:slug', async (c) => {
		const slug = c.req.param('slug');
		const db = getDB();
		const [site] = await db.select().from(sites).where(eq(sites.slug, slug));
		if (!site) {
			return c.text('site not found', 404);
		}
		const data = (await c.req.json()) as { description?: string };
		await db
			.update(sites)
			.set({ description: data.description ?? '' })
			.where(eq(sites.id, site.id));
		return c.body(null, 204);
	});

	api.put('/sites/:slug/sets', async (c) => {
		const slug = c.req.param('slug');
		const db = getDB();
		const [site] = await db.select().from(sites).where(eq(sites.slug, slug));
		if (!site) {
			return c.text('site not found', 404);
		}

		// Capture previous effective serial so removing a newer set still advances the serial
		const prevSets = await db
			.select({ updatedAt: recordSets.updatedAt })
			.from(siteSets)
			.innerJoin(recordSets, eq(recordSets.id, siteSets.setId))
			.where(eq(siteSets.siteId, site.id));
		const prevEffectiveSerial = Math.max(site.updatedAt, ...prevSets.map((s) => s.updatedAt));

		const data = (await c.req.json()) as { sets?: string[] };
		const slugs: string[] = Array.isArray(data.sets) ? data.sets : [];

		const setRows =
			slugs.length > 0
				? await db.select({ id: recordSets.id, slug: recordSets.slug }).from(recordSets)
				: [];
		const validIds = setRows.filter((r) => slugs.includes(r.slug)).map((r) => r.id);

		await db.delete(siteSets).where(eq(siteSets.siteId, site.id));
		if (validIds.length > 0) {
			await db.insert(siteSets).values(validIds.map((setId) => ({ siteId: site.id, setId })));
		}

		await bumpSiteUpdatedAt(db, site.id, prevEffectiveSerial + 1);
		return c.body(null, 200);
	});

	// ── API Keys ─────────────────────────────────────────────────────────────
	api.get('/keys', async (c) => {
		const db = getDB();
		const rows = await db
			.select({
				id: apiKeys.id,
				name: apiKeys.name,
				createdAt: apiKeys.createdAt,
				lastUsedAt: apiKeys.lastUsedAt
			})
			.from(apiKeys);
		return c.json(rows);
	});

	api.post('/keys', async (c) => {
		const data = (await c.req.json()) as { name?: string };
		if (!data.name?.trim()) {
			return c.text('name required', 400);
		}
		const key = generateApiKey();
		const hash = await hashApiKey(key);
		const db = getDB();
		await db.insert(apiKeys).values({
			name: data.name.trim(),
			keyHash: hash,
			createdAt: Date.now()
		});
		return c.json({ key }, 201);
	});

	api.delete('/keys', async (c) => {
		const data = (await c.req.json()) as { id?: number };
		if (!data.id) {
			return c.text('id required', 400);
		}
		const db = getDB();
		const deleted = await db
			.delete(apiKeys)
			.where(eq(apiKeys.id, data.id))
			.returning({ id: apiKeys.id });
		if (deleted.length === 0) {
			return c.text('not found', 404);
		}
		return c.body(null, 204);
	});

	return api;
}
