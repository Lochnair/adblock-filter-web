import type { InferSelectModel } from 'drizzle-orm';
import type { records as recordsTable } from '../db/schema';
import { DNS_RR_TYPES, type RecordTuple } from './record-types';

export type DNSRecord = InferSelectModel<typeof recordsTable>;

const DNS_RR_TYPES_SET = new Set<string>(DNS_RR_TYPES);

function formatValueForAGH(type: string, value: string): string {
	if (type !== 'HTTPS' && type !== 'SVCB') {
		return value;
	}
	// AGH dnsrewrite only supports a single alpn token (not comma-separated alpn=h2,h3)
	return value
		.trim()
		.split(/\s+/)
		.map((part) => {
			if (!part.startsWith('alpn=')) return part;
			let raw = part.slice(5);
			if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
				raw = raw.slice(1, -1);
			}
			const firstToken = raw.split(',')[0] ?? raw;
			return `alpn=${firstToken}`;
		})
		.join(' ');
}

export function toFilter(record: RecordTuple): string {
	if (record.type === 'REFUSED') {
		return record.value
			? `||${record.name}^$dnstype=${record.value},dnsrewrite=REFUSED`
			: `${record.name}$dnsrewrite=REFUSED`;
	}
	if (record.type === 'NXDOMAIN') {
		return record.value
			? `||${record.name}^$dnstype=${record.value},dnsrewrite=NXDOMAIN;;`
			: `${record.name}$dnsrewrite=NXDOMAIN;;`;
	}
	// Empty value on an RR type = NODATA (NOERROR with empty answer) for that query type
	if (!record.value) {
		return `||${record.name}^$dnstype=${record.type},dnsrewrite=NOERROR;;`;
	}
	const formattedValue = formatValueForAGH(record.type, record.value);
	return `${record.name}$dnsrewrite=NOERROR;${record.type};${formattedValue}`;
}

export function generateFilter(records: RecordTuple[]): string {
	const groups = new Map<string, RecordTuple[]>();
	for (const record of records) {
		const arr = groups.get(record.name);
		if (arr) arr.push(record);
		else groups.set(record.name, [record]);
	}

	const lines: string[] = [];

	for (const [name, recs] of [...groups.entries()].sort((a, b) =>
		a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0
	)) {
		for (const r of recs) {
			lines.push(toFilter(r));
		}
		const types = new Set<string>(recs.map((r) => r.type).filter((t) => DNS_RR_TYPES_SET.has(t)));
		for (const r of recs) {
			if ((r.type === 'NXDOMAIN' || r.type === 'REFUSED') && r.value) {
				types.add(r.value);
			}
		}
		types.add('SOA');
		if (types.size > 1) {
			const exclusions = Array.from(types)
				.map((t) => `~${t}`)
				.join('|');
			lines.push(`||${name}^$dnstype=${exclusions}`);
		}
	}

	return lines.join('\n');
}
