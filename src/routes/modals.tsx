import { Hono } from 'hono';
import { and, asc, eq, inArray, ne, sql } from 'drizzle-orm';
import { generateApiKey, hashApiKey } from '../auth/token';
import { getDB } from '../db/client';
import { apiKeys, records, recordSets, sites, siteSets } from '../db/schema';
import { parseFilterRules } from '../domain/filter-parser';
import { bumpSetUpdatedAt, bumpSiteUpdatedAt, nowUnixSec } from '../domain/queries';
import { DNS_RR_TYPES, type RecordType } from '../domain/record-types';
import { validateRecord } from '../domain/validation';
import {
	ImportModalFragment,
	KeyModalFragment,
	RecordModalFragment,
	SetModalFragment,
	SiteEditorModalFragment,
	SiteModalFragment
} from '../views/components/Modals';

const RR_TYPES_SET = new Set<string>(DNS_RR_TYPES);

function str(val: unknown): string {
	return typeof val === 'string' ? val.trim() : '';
}

function assembleValueFromForm(body: Record<string, unknown>, type: RecordType): string {
	const nodata = RR_TYPES_SET.has(type) && body.nodata === '1';
	if (nodata) return '';
	if (type === 'NXDOMAIN' || type === 'REFUSED') return str(body.scope);
	if (type === 'MX') return `${str(body.mx_priority)} ${str(body.mx_exchange)}`.trim();
	if (type === 'SRV') {
		return [str(body.srv_priority), str(body.srv_weight), str(body.srv_port), str(body.srv_target)]
			.join(' ')
			.trim();
	}
	if (type === 'HTTPS' || type === 'SVCB') {
		const parts = [str(body.https_priority), str(body.https_target)];
		if (str(body.https_alpn)) parts.push(`alpn=${str(body.https_alpn)}`);
		if (str(body.https_port)) parts.push(`port=${str(body.https_port)}`);
		if (str(body.https_ipv4hint)) parts.push(`ipv4hint=${str(body.https_ipv4hint)}`);
		if (str(body.https_ipv6hint)) parts.push(`ipv6hint=${str(body.https_ipv6hint)}`);
		return parts.join(' ').trim();
	}
	return typeof body.value === 'string' ? body.value : '';
}

export function registerModalRoutes(app: Hono): void {
	// ── Record Modal ─────────────────────────────────────────────────────────
	app.get('/ui/modals/record', async (c) => {
		c.header('Cache-Control', 'no-store');
		const set = c.req.query('set') ?? 'default';
		const idParam = c.req.query('id');

		if (idParam) {
			const db = getDB();
			const [rec] = await db
				.select()
				.from(records)
				.where(eq(records.id, Number(idParam)));
			if (rec) {
				const type = rec.type as RecordType;
				const nodata = RR_TYPES_SET.has(type) && rec.value === '';
				return c.html(
					<RecordModalFragment
						id={rec.id}
						set={set}
						name={rec.name}
						type={type}
						value={rec.value}
						nodata={nodata}
					/>
				);
			}
		}

		return c.html(
			<RecordModalFragment
				set={set}
				name={c.req.query('name') ?? ''}
				type="A"
				value=""
				nodata={false}
			/>
		);
	});

	app.post('/ui/modals/record', async (c) => {
		c.header('Cache-Control', 'no-store');
		const body = await c.req.parseBody();
		const setSlug = str(body.set) || 'default';
		const name = str(body.name);
		const type = (str(body.type) || 'A') as RecordType;
		const nodata = RR_TYPES_SET.has(type) && body.nodata === '1';
		const value = assembleValueFromForm(body, type);

		const error = validateRecord({ name, type, value });
		if (error) {
			return c.html(
				<RecordModalFragment
					set={setSlug}
					name={name}
					type={type}
					value={value}
					nodata={nodata}
					error={error}
				/>
			);
		}

		const db = getDB();
		const [set] = await db
			.select({ id: recordSets.id })
			.from(recordSets)
			.where(eq(recordSets.slug, setSlug));
		if (!set) {
			return c.html(
				<RecordModalFragment
					set={setSlug}
					name={name}
					type={type}
					value={value}
					nodata={nodata}
					error="record set not found"
				/>
			);
		}

		const dup = await db
			.select({ id: records.id })
			.from(records)
			.where(
				and(
					eq(records.setId, set.id),
					eq(records.name, name),
					eq(records.type, type),
					eq(records.value, value)
				)
			);
		if (dup.length) {
			return c.html(
				<RecordModalFragment
					set={setSlug}
					name={name}
					type={type}
					value={value}
					nodata={nodata}
					error="duplicate record"
				/>
			);
		}

		await db.insert(records).values({ name, type, value, setId: set.id });
		await bumpSetUpdatedAt(db, set.id);

		return c.body(null, 204, {
			'HX-Trigger': JSON.stringify({ closeModal: true, refreshSets: true })
		});
	});

	app.put('/ui/modals/record', async (c) => {
		c.header('Cache-Control', 'no-store');
		const body = await c.req.parseBody();
		const id = Number(body.id);
		const setSlug = str(body.set) || 'default';
		const name = str(body.name);
		const type = (str(body.type) || 'A') as RecordType;
		const nodata = RR_TYPES_SET.has(type) && body.nodata === '1';
		const value = assembleValueFromForm(body, type);

		const error = !id ? 'missing record id' : validateRecord({ name, type, value });
		if (error) {
			return c.html(
				<RecordModalFragment
					id={id || undefined}
					set={setSlug}
					name={name}
					type={type}
					value={value}
					nodata={nodata}
					error={error}
				/>
			);
		}

		const db = getDB();
		const [rec] = await db.select().from(records).where(eq(records.id, id));
		if (!rec) {
			return c.html(
				<RecordModalFragment
					id={id}
					set={setSlug}
					name={name}
					type={type}
					value={value}
					nodata={nodata}
					error="record not found"
				/>
			);
		}

		const dup = await db
			.select({ id: records.id })
			.from(records)
			.where(
				and(
					eq(records.setId, rec.setId),
					eq(records.name, name),
					eq(records.type, type),
					eq(records.value, value),
					ne(records.id, id)
				)
			);
		if (dup.length) {
			return c.html(
				<RecordModalFragment
					id={id}
					set={setSlug}
					name={name}
					type={type}
					value={value}
					nodata={nodata}
					error="duplicate record"
				/>
			);
		}

		await db.update(records).set({ name, type, value }).where(eq(records.id, id));
		await bumpSetUpdatedAt(db, rec.setId);

		return c.body(null, 204, {
			'HX-Trigger': JSON.stringify({ closeModal: true, refreshSets: true })
		});
	});

	// ── Record Set Modal ─────────────────────────────────────────────────────
	app.get('/ui/modals/set', (c) => {
		c.header('Cache-Control', 'no-store');
		return c.html(<SetModalFragment />);
	});

	app.post('/ui/modals/set', async (c) => {
		c.header('Cache-Control', 'no-store');
		const body = await c.req.parseBody();
		const slug = str(body.slug);

		if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
			return c.html(<SetModalFragment slug={slug} error="invalid slug" />);
		}

		const db = getDB();
		const [existing] = await db
			.select({ id: recordSets.id })
			.from(recordSets)
			.where(eq(recordSets.slug, slug));
		if (existing) {
			return c.html(<SetModalFragment slug={slug} error="duplicate slug" />);
		}

		const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(recordSets);
		await db.insert(recordSets).values({
			slug,
			position: Number(count) + 1,
			updatedAt: nowUnixSec()
		});

		return c.body(null, 204, {
			'HX-Trigger': JSON.stringify({ closeModal: true, selectSet: slug })
		});
	});

	// ── Import Modal ─────────────────────────────────────────────────────────
	app.get('/ui/modals/import', (c) => {
		c.header('Cache-Control', 'no-store');
		const setSlug = c.req.query('set') ?? 'default';
		return c.html(<ImportModalFragment setSlug={setSlug} />);
	});

	app.post('/ui/modals/import', async (c) => {
		c.header('Cache-Control', 'no-store');
		const body = await c.req.parseBody();
		const setSlug = str(body.setSlug) || 'default';
		const rules = typeof body.rules === 'string' ? body.rules : '';

		if (!rules.trim()) {
			return c.html(<ImportModalFragment setSlug={setSlug} error="paste at least one rule" />);
		}

		const db = getDB();
		const [set] = await db.select().from(recordSets).where(eq(recordSets.slug, setSlug));
		if (!set) {
			return c.html(
				<ImportModalFragment setSlug={setSlug} rules={rules} error="record set not found" />
			);
		}

		const { records: parsed, skipped: unrecognized } = parseFilterRules(rules);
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
			c.header('HX-Trigger', 'refreshSets');
		}

		return c.html(
			<ImportModalFragment
				setSlug={setSlug}
				rules=""
				result={{ imported, duplicate, invalid, unrecognized, errors }}
			/>
		);
	});

	// ── Site Create & Edit Modals ────────────────────────────────────────────
	app.get('/ui/modals/site', (c) => {
		c.header('Cache-Control', 'no-store');
		return c.html(<SiteModalFragment />);
	});

	app.post('/ui/modals/site', async (c) => {
		c.header('Cache-Control', 'no-store');
		const body = await c.req.parseBody();
		const slug = str(body.slug);
		const description = str(body.description);

		if (!slug || !/^[a-z0-9-]+$/i.test(slug)) {
			return c.html(
				<SiteModalFragment slug={slug} description={description} error="invalid slug" />
			);
		}

		const db = getDB();
		const [existing] = await db.select({ id: sites.id }).from(sites).where(eq(sites.slug, slug));
		if (existing) {
			return c.html(
				<SiteModalFragment slug={slug} description={description} error="duplicate slug" />
			);
		}

		const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(sites);
		await db.insert(sites).values({
			slug,
			description,
			position: Number(count) + 1,
			updatedAt: nowUnixSec()
		});

		return c.body(null, 204, {
			'HX-Trigger': JSON.stringify({ closeModal: true, refreshSites: true })
		});
	});

	app.get('/ui/modals/site/:slug', async (c) => {
		c.header('Cache-Control', 'no-store');
		const slug = c.req.param('slug');
		const db = getDB();
		const [site] = await db.select().from(sites).where(eq(sites.slug, slug));
		if (!site) return c.text('site not found', 404);

		const [assigned, allSets] = await Promise.all([
			db
				.select({ slug: recordSets.slug })
				.from(siteSets)
				.innerJoin(recordSets, eq(recordSets.id, siteSets.setId))
				.where(eq(siteSets.siteId, site.id)),
			db
				.select({ slug: recordSets.slug })
				.from(recordSets)
				.orderBy(asc(recordSets.position), asc(recordSets.slug))
		]);

		return c.html(
			<SiteEditorModalFragment
				slug={site.slug}
				description={site.description}
				selectedSets={assigned.map((r) => r.slug)}
				availableSets={allSets.map((s) => s.slug)}
			/>
		);
	});

	app.put('/ui/modals/site/:slug', async (c) => {
		c.header('Cache-Control', 'no-store');
		const slug = c.req.param('slug');
		const db = getDB();
		const [site] = await db.select().from(sites).where(eq(sites.slug, slug));
		if (!site) return c.text('site not found', 404);

		const body = await c.req.parseBody({ all: true });
		const description = typeof body.description === 'string' ? body.description : '';
		const rawSets = body.sets;
		const slugs: string[] = Array.isArray(rawSets)
			? rawSets.filter((v): v is string => typeof v === 'string')
			: typeof rawSets === 'string'
				? [rawSets]
				: [];

		const prevSets = await db
			.select({ updatedAt: recordSets.updatedAt })
			.from(siteSets)
			.innerJoin(recordSets, eq(recordSets.id, siteSets.setId))
			.where(eq(siteSets.siteId, site.id));
		const prevEffectiveSerial = Math.max(site.updatedAt, ...prevSets.map((s) => s.updatedAt));

		const setRows =
			slugs.length > 0
				? await db.select({ id: recordSets.id, slug: recordSets.slug }).from(recordSets)
				: [];
		const validIds = setRows.filter((r) => slugs.includes(r.slug)).map((r) => r.id);

		await db.update(sites).set({ description }).where(eq(sites.id, site.id));
		await db.delete(siteSets).where(eq(siteSets.siteId, site.id));
		if (validIds.length > 0) {
			await db.insert(siteSets).values(validIds.map((setId) => ({ siteId: site.id, setId })));
		}
		await bumpSiteUpdatedAt(db, site.id, prevEffectiveSerial + 1);

		return c.body(null, 204, {
			'HX-Trigger': JSON.stringify({ closeModal: true, refreshSites: true })
		});
	});

	// ── API Key Modal ────────────────────────────────────────────────────────
	app.get('/ui/modals/key', (c) => {
		c.header('Cache-Control', 'no-store');
		return c.html(<KeyModalFragment />);
	});

	app.post('/ui/modals/key', async (c) => {
		c.header('Cache-Control', 'no-store');
		const body = await c.req.parseBody();
		const name = str(body.name);
		if (!name) {
			return c.html(<KeyModalFragment name={name} error="name required" />);
		}

		const key = generateApiKey();
		const hash = await hashApiKey(key);
		const db = getDB();
		await db.insert(apiKeys).values({
			name,
			keyHash: hash,
			createdAt: Date.now()
		});

		c.header('HX-Trigger', 'refreshKeys');
		return c.html(<KeyModalFragment createdKey={key} />);
	});

	// ── HTMX Delete Endpoints ────────────────────────────────────────────────
	app.delete('/ui/records/:id', async (c) => {
		const id = Number(c.req.param('id'));
		if (!id) return c.text('id required', 400);
		const db = getDB();
		const deleted = await db
			.delete(records)
			.where(eq(records.id, id))
			.returning({ id: records.id, setId: records.setId });
		if (deleted.length > 0) {
			await bumpSetUpdatedAt(db, deleted[0].setId);
		}
		return c.body(null, 204, { 'HX-Trigger': 'refreshSets' });
	});

	// Bulk delete: remove every record for one or more hostnames in a set
	app.post('/ui/sets/:slug/delete-hosts', async (c) => {
		const slug = c.req.param('slug');
		const body = await c.req.parseBody({ all: true });
		const raw = body.host;
		const hosts = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
			(h): h is string => typeof h === 'string' && h !== ''
		);
		if (hosts.length > 0) {
			const db = getDB();
			const [set] = await db.select().from(recordSets).where(eq(recordSets.slug, slug));
			if (set) {
				const deleted = await db
					.delete(records)
					.where(and(eq(records.setId, set.id), inArray(records.name, hosts)))
					.returning({ id: records.id });
				if (deleted.length > 0) {
					await bumpSetUpdatedAt(db, set.id);
				}
			}
		}
		return c.body(null, 204, { 'HX-Trigger': 'refreshSets' });
	});

	app.delete('/ui/sets/:slug', async (c) => {
		const slug = c.req.param('slug');
		const db = getDB();
		const [set] = await db.select().from(recordSets).where(eq(recordSets.slug, slug));
		if (set) {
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
		}
		return c.body(null, 204, { 'HX-Trigger': JSON.stringify({ selectSet: '' }) });
	});

	app.delete('/ui/sites/:slug', async (c) => {
		const slug = c.req.param('slug');
		const db = getDB();
		const [site] = await db.select().from(sites).where(eq(sites.slug, slug));
		if (site) {
			await db.delete(siteSets).where(eq(siteSets.siteId, site.id));
			await db.delete(sites).where(eq(sites.id, site.id));
		}
		return c.body(null, 204, { 'HX-Trigger': 'refreshSites' });
	});

	app.delete('/ui/keys/:id', async (c) => {
		const id = Number(c.req.param('id'));
		if (!id) return c.text('id required', 400);
		const db = getDB();
		await db.delete(apiKeys).where(eq(apiKeys.id, id));
		return c.body(null, 204, { 'HX-Trigger': 'refreshKeys' });
	});
}
