import { Hono } from 'hono';
import { asc, eq } from 'drizzle-orm';
import { getDB } from '../db/client';
import { apiKeys, records, recordSets, sites, siteSets } from '../db/schema';
import { Layout } from '../views/layout';
import { SetsSection } from '../views/components/SetsSection';
import { SitesSection } from '../views/components/SitesSection';
import { KeysSection } from '../views/components/KeysSection';

type Section = 'sets' | 'sites' | 'keys';

async function loadSetsData(requestedSlug?: string) {
	const db = getDB();
	const allSets = await db
		.select()
		.from(recordSets)
		.orderBy(asc(recordSets.position), asc(recordSets.slug));

	const selectedSet =
		requestedSlug && allSets.some((s) => s.slug === requestedSlug)
			? requestedSlug
			: (allSets[0]?.slug ?? 'default');

	const current = allSets.find((s) => s.slug === selectedSet);
	const rows = current ? await db.select().from(records).where(eq(records.setId, current.id)) : [];

	return { sets: allSets, selectedSet, records: rows };
}

async function loadSitesData() {
	const db = getDB();
	const allSites = await db.select().from(sites).orderBy(asc(sites.position), asc(sites.slug));

	return Promise.all(
		allSites.map(async (site) => {
			const rows = await db
				.select({ slug: recordSets.slug })
				.from(siteSets)
				.innerJoin(recordSets, eq(recordSets.id, siteSets.setId))
				.where(eq(siteSets.siteId, site.id));
			return { ...site, sets: rows.map((r) => r.slug) };
		})
	);
}

async function loadKeysData() {
	const db = getDB();
	return db
		.select({
			id: apiKeys.id,
			name: apiKeys.name,
			createdAt: apiKeys.createdAt,
			lastUsedAt: apiKeys.lastUsedAt
		})
		.from(apiKeys);
}

export function registerUiRoutes(app: Hono): void {
	app.get('/', async (c) => {
		const rawSection = c.req.query('section');
		const section: Section = rawSection === 'sites' || rawSection === 'keys' ? rawSection : 'sets';
		const sortMode = c.req.query('sort') === 'alpha' ? 'alpha' : 'manual';

		const [setsData, siteRows, keys] = await Promise.all([
			loadSetsData(c.req.query('set')),
			loadSitesData(),
			loadKeysData()
		]);

		c.header('Cache-Control', 'no-store');
		return c.html(
			<Layout>
				<ul class="nav nav-pills mb-4 gap-2">
					{(
						[
							['sets', 'Record Sets', 0],
							['sites', 'Sites', siteRows.length],
							['keys', 'API Keys', keys.length]
						] as const
					).map(([id, label, count]) => (
						<li key={id} class="nav-item">
							<a href={`/?section=${id}`} class={`nav-link ${section === id ? 'active' : ''}`}>
								{label}
								{count > 0 && (
									<span
										class={`badge ms-2 ${section === id ? 'bg-white text-primary' : 'bg-secondary-lt'}`}
									>
										{count}
									</span>
								)}
							</a>
						</li>
					))}
				</ul>

				{section === 'sets' && (
					<SetsSection
						sets={setsData.sets}
						selectedSet={setsData.selectedSet}
						records={setsData.records}
						sortMode={sortMode}
					/>
				)}
				{section === 'sites' && <SitesSection sites={siteRows} sortMode={sortMode} />}
				{section === 'keys' && <KeysSection keys={keys} />}
			</Layout>
		);
	});

	app.get('/ui/sets', async (c) => {
		const sortMode = c.req.query('sort') === 'alpha' ? 'alpha' : 'manual';
		const { sets, selectedSet, records: rows } = await loadSetsData(c.req.query('set'));
		c.header('Cache-Control', 'no-store');
		return c.html(
			<SetsSection sets={sets} selectedSet={selectedSet} records={rows} sortMode={sortMode} />
		);
	});

	app.get('/ui/sites', async (c) => {
		const sortMode = c.req.query('sort') === 'alpha' ? 'alpha' : 'manual';
		const siteRows = await loadSitesData();
		c.header('Cache-Control', 'no-store');
		return c.html(<SitesSection sites={siteRows} sortMode={sortMode} />);
	});

	app.get('/ui/keys', async (c) => {
		const keys = await loadKeysData();
		c.header('Cache-Control', 'no-store');
		return c.html(<KeysSection keys={keys} />);
	});
}
