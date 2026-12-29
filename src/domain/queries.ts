import { eq, sql } from 'drizzle-orm';
import type { AppDB } from '../db/client';
import { records, recordSets, sites, siteSets } from '../db/schema';
import type { RecordTuple } from './record-types';

export function nowUnixSec(): number {
	return Math.floor(Date.now() / 1000);
}

export async function bumpSetUpdatedAt(db: AppDB, setId: number): Promise<void> {
	const now = nowUnixSec();
	await db
		.update(recordSets)
		.set({
			updatedAt: sql`MAX(${now}, ${recordSets.updatedAt} + 1)`
		})
		.where(eq(recordSets.id, setId));
}

export async function bumpSiteUpdatedAt(db: AppDB, siteId: number, minSerial = 0): Promise<void> {
	const now = nowUnixSec();
	const floor = Math.max(now, minSerial);
	await db
		.update(sites)
		.set({
			updatedAt: sql`MAX(${floor}, ${sites.updatedAt} + 1)`
		})
		.where(eq(sites.id, siteId));
}

export async function getSetRecordsAndSerial(
	db: AppDB,
	slug: string
): Promise<{ records: RecordTuple[]; serial: number } | null> {
	const [set] = await db.select().from(recordSets).where(eq(recordSets.slug, slug));
	if (!set) return null;

	const rows = await db
		.select({
			name: records.name,
			type: records.type,
			value: records.value
		})
		.from(records)
		.where(eq(records.setId, set.id));

	return {
		records: rows,
		serial: Math.max(set.updatedAt, 1)
	};
}

export async function getSiteRecordsAndSerial(
	db: AppDB,
	slug: string
): Promise<{ records: RecordTuple[]; serial: number } | null> {
	const [site] = await db.select().from(sites).where(eq(sites.slug, slug));
	if (!site) return null;

	// Deduplicate identical (name, type, value) rows across assigned sets
	const [rows, assignedSets] = await Promise.all([
		db
			.selectDistinct({
				name: records.name,
				type: records.type,
				value: records.value
			})
			.from(records)
			.innerJoin(siteSets, eq(siteSets.setId, records.setId))
			.where(eq(siteSets.siteId, site.id)),
		db
			.select({ updatedAt: recordSets.updatedAt })
			.from(siteSets)
			.innerJoin(recordSets, eq(recordSets.id, siteSets.setId))
			.where(eq(siteSets.siteId, site.id))
	]);

	const maxSetUpdated = assignedSets.reduce((max, s) => Math.max(max, s.updatedAt), 0);
	const serial = Math.max(site.updatedAt, maxSetUpdated, 1);

	return { records: rows, serial };
}
