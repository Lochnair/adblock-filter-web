import { DNS_RR_TYPES, type RecordTuple } from './record-types';

const DNS_RR_TYPES_SET = new Set<string>(DNS_RR_TYPES);

function normalizeOwner(name: string): string {
	return name.trim().replace(/\.+$/, '').toLowerCase();
}

function ensureTrailingDot(target: string): string {
	const trimmed = target.trim();
	if (trimmed === '.' || trimmed.endsWith('.')) return trimmed;
	return `${trimmed}.`;
}

function formatTxtRdata(value: string): string {
	const trimmed = value.trim();
	if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
		return trimmed;
	}
	const escaped = value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
	if (escaped.length <= 255) {
		return `"${escaped}"`;
	}
	const chunks: string[] = [];
	for (let i = 0; i < escaped.length; i += 255) {
		chunks.push(`"${escaped.slice(i, i + 255)}"`);
	}
	return chunks.join(' ');
}

function formatHttpsOrSvcbRdata(value: string): string {
	const parts = value.trim().split(/\s+/);
	if (parts.length < 2) return value.trim();
	const [priority, rawTarget, ...params] = parts;
	const target = rawTarget === '.' ? '.' : ensureTrailingDot(rawTarget);

	const formattedParams = params.map((param) => {
		if (param.startsWith('alpn=')) {
			let raw = param.slice(5);
			if (raw.length >= 2 && raw.startsWith('"') && raw.endsWith('"')) {
				raw = raw.slice(1, -1);
			}
			return `alpn="${raw}"`;
		}
		return param;
	});

	return [priority, target, ...formattedParams].join(' ');
}

function formatLocalDataLine(owner: string, rec: RecordTuple): string {
	switch (rec.type) {
		case 'A':
		case 'AAAA':
			return `${owner} IN ${rec.type} ${rec.value.trim()}`;
		case 'CNAME':
		case 'PTR':
			return `${owner} IN ${rec.type} ${ensureTrailingDot(rec.value)}`;
		case 'MX': {
			const [priority, exchange] = rec.value.trim().split(/\s+/);
			return `${owner} IN MX ${priority} ${ensureTrailingDot(exchange)}`;
		}
		case 'SRV': {
			const [priority, weight, port, target] = rec.value.trim().split(/\s+/);
			return `${owner} IN SRV ${priority} ${weight} ${port} ${ensureTrailingDot(target)}`;
		}
		case 'TXT':
			return `${owner} IN TXT ${formatTxtRdata(rec.value)}`;
		case 'HTTPS':
		case 'SVCB':
			return `${owner} IN ${rec.type} ${formatHttpsOrSvcbRdata(rec.value)}`;
		default:
			return `${owner} IN ${rec.type} ${rec.value.trim()}`;
	}
}

function cmpStr(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

function describeRecord(r: RecordTuple): string {
	return r.value ? `${r.type} ${r.value}` : r.type;
}

export function generateRpz(records: RecordTuple[], serial: number): string {
	const safeSerial = Math.max(1, Math.floor(serial));
	const header = [
		'$TTL 60',
		`@ IN SOA localhost. root.localhost. ${safeSerial} 300 60 604800 60`,
		'@ IN NS localhost.'
	];

	// Defensive dedup on normalized (owner, type, value)
	const seen = new Set<string>();
	const groups = new Map<string, RecordTuple[]>();

	for (const rec of records) {
		const owner = normalizeOwner(rec.name);
		const normalized: RecordTuple = { name: owner, type: rec.type, value: rec.value };
		const key = `${owner}\0${rec.type}\0${rec.value}`;
		if (seen.has(key)) continue;
		seen.add(key);

		const arr = groups.get(owner);
		if (arr) arr.push(normalized);
		else groups.set(owner, [normalized]);
	}

	const body: string[] = [];

	for (const [owner, recs] of [...groups.entries()].sort((a, b) => cmpStr(a[0], b[0]))) {
		const sorted = [...recs].sort((a, b) => cmpStr(a.type, b.type) || cmpStr(a.value, b.value));

		// Guard 1: Global NXDOMAIN / REFUSED emits CNAME ., which cannot coexist with any other RR
		const globalBlock = sorted.find(
			(r) => (r.type === 'NXDOMAIN' || r.type === 'REFUSED') && r.value === ''
		);
		if (globalBlock) {
			body.push(`${owner} IN CNAME .`);
			for (const r of sorted) {
				if (r === globalBlock) continue;
				if ((r.type === 'NXDOMAIN' || r.type === 'REFUSED') && r.value === '') continue;
				body.push(`; skipped ${owner} ${describeRecord(r)} (conflicts with CNAME .)`);
			}
			continue;
		}

		// Guard 2: CNAME local data cannot coexist with any other RR (or another CNAME) on the same owner
		const primaryCname = sorted.find((r) => r.type === 'CNAME' && r.value !== '');
		if (primaryCname) {
			body.push(formatLocalDataLine(owner, primaryCname));
			for (const r of sorted) {
				if (r === primaryCname) continue;
				body.push(`; skipped ${owner} ${describeRecord(r)} (conflicts with CNAME)`);
			}
			continue;
		}

		const hasLocalData = sorted.some((r) => DNS_RR_TYPES_SET.has(r.type) && r.value !== '');

		for (const r of sorted) {
			// QTYPE-scoped NXDOMAIN / REFUSED
			if ((r.type === 'NXDOMAIN' || r.type === 'REFUSED') && r.value !== '') {
				if (!hasLocalData) {
					body.push(`; skipped ${owner} ${r.type} ${r.value} (QTYPE-scoped rule)`);
				}
				continue;
			}

			// Per-type NODATA (RR type with empty value)
			if (DNS_RR_TYPES_SET.has(r.type) && r.value === '') {
				if (!hasLocalData) {
					body.push(`; skipped ${owner} ${r.type} NODATA (QTYPE-scoped rule)`);
				}
				continue;
			}

			// Local Data record
			body.push(formatLocalDataLine(owner, r));
		}
	}

	return [...header, ...(body.length > 0 ? ['', ...body] : [])].join('\n') + '\n';
}
