/**
 * One-off converter for a Cloudflare D1 data-only dump:
 *   wrangler d1 export <db> --remote --no-schema --output=d1-export.sql
 *   tsx scripts/convert-d1-dump.ts d1-export.sql horizon-import.sql
 *   bunny db shell -e horizon-import.sql
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [inputPath, outputPath] = process.argv.slice(2);
if (!inputPath) {
	console.error('Usage: tsx scripts/convert-d1-dump.ts <input.sql> [output.sql]');
	process.exit(1);
}

const raw = readFileSync(inputPath, 'utf8');

const buckets: Record<string, string[]> = {
	record_sets: [],
	sites: [],
	records: [],
	site_sets: [],
	api_keys: [],
	other: []
};

for (const rawLine of raw.split('\n')) {
	const line = rawLine.trim();
	if (!line) continue;

	// Skip D1 internal metadata tables, sqlite_sequence, and PRAGMAs
	if (/\b(d1_migrations|sqlite_sequence|_cf_KV)\b/i.test(line) || /^PRAGMA\b/i.test(line)) {
		continue;
	}

	let converted = line;

	// Positional INSERTs from D1 lack the new updated_at column — add explicit column lists
	converted = converted.replace(
		/^INSERT INTO\s+["`]?filter_lists["`]?\s+VALUES\s*\(/i,
		'INSERT INTO "record_sets" ("id", "slug", "position") VALUES('
	);
	converted = converted.replace(
		/^INSERT INTO\s+["`]?sites["`]?\s+VALUES\s*\(/i,
		'INSERT INTO "sites" ("id", "slug", "description", "position") VALUES('
	);

	// Table renames (covers both positional and column-listed INSERTs)
	converted = converted.replace(
		/^(INSERT INTO\s+)["`]?filter_lists["`]?(\s*\()/i,
		'$1"record_sets"$2'
	);
	converted = converted.replace(/^(INSERT INTO\s+)["`]?dns_records["`]?(\s)/i, '$1"records"$2');
	converted = converted.replace(/^(INSERT INTO\s+)["`]?site_lists["`]?(\s)/i, '$1"site_sets"$2');

	// Column rename: list_id -> set_id (only inside INSERT column lists)
	converted = converted.replace(
		/^(INSERT INTO\s+"(?:records|site_sets)"\s*\([^)]*)\blist_id\b/i,
		'$1set_id'
	);

	// Group in foreign-key-safe order: parents before children
	const tableMatch = converted.match(/^INSERT INTO\s+"?(\w+)"?/i);
	const table = tableMatch?.[1]?.toLowerCase() ?? 'other';
	if (table in buckets) {
		buckets[table].push(converted);
	} else {
		buckets.other.push(converted);
	}
}

const outLines: string[] = [
	'-- Converted from Cloudflare D1 dump for Horizon',
	'DELETE FROM "record_sets" WHERE "id" = 1 AND "slug" = \'default\';',
	...buckets.record_sets,
	...buckets.sites,
	...buckets.records,
	...buckets.site_sets,
	...buckets.api_keys,
	...buckets.other,
	'UPDATE "record_sets" SET "updated_at" = CAST(strftime(\'%s\', \'now\') AS integer) WHERE "updated_at" = 0;',
	'UPDATE "sites" SET "updated_at" = CAST(strftime(\'%s\', \'now\') AS integer) WHERE "updated_at" = 0;',
	''
];

const result = outLines.join('\n');
if (outputPath) {
	writeFileSync(outputPath, result, 'utf8');
	console.log(`Wrote ${outputPath}`);
} else {
	process.stdout.write(result);
}
