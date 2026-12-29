import isValidDomain from 'is-valid-domain';
import ipaddr from 'ipaddr.js';
import { RECORD_TYPES, DNS_RR_TYPES, type RecordType, type DNSRRType } from './record-types';

export interface RecordInput {
	name: string;
	type: RecordType;
	value: string;
}

const isSingleLabel = (d: string) => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/i.test(d);
const isDomain = (d: string) => {
	const stripped = d.endsWith('.') ? d.slice(0, -1) : d;
	return (
		isSingleLabel(stripped) || isValidDomain(stripped, { subdomain: true, allowUnicode: true })
	);
};

function stripQuotes(s: string): string {
	return s.length >= 2 && s.startsWith('"') && s.endsWith('"') ? s.slice(1, -1) : s;
}

export function validateRecord(rec: RecordInput): string | null {
	if (!rec.name || !rec.type || rec.value === undefined) {
		return 'missing fields';
	}
	if (!RECORD_TYPES.includes(rec.type)) {
		return 'unsupported record type';
	}
	if (rec.type !== 'PTR' && !isDomain(rec.name)) {
		return 'invalid hostname';
	}
	if (rec.type === 'PTR' && !/^\d+\.\d+\.\d+\.\d+\.in-addr\.arpa$/i.test(rec.name)) {
		return 'invalid PTR name';
	}
	switch (rec.type) {
		case 'A':
			if (rec.value === '') break; // NODATA
			if (!ipaddr.isValid(rec.value) || ipaddr.parse(rec.value).kind() !== 'ipv4') {
				return 'invalid IPv4 address';
			}
			break;
		case 'AAAA':
			if (rec.value === '') break; // NODATA
			if (!ipaddr.isValid(rec.value) || ipaddr.parse(rec.value).kind() !== 'ipv6') {
				return 'invalid IPv6 address';
			}
			break;
		case 'CNAME':
			if (rec.value === '') break; // NODATA
			if (!isDomain(rec.value)) return 'invalid domain';
			break;
		case 'MX': {
			if (rec.value === '') break; // NODATA
			const parts = rec.value.trim().split(/\s+/);
			if (parts.length !== 2) return 'invalid MX value';
			const [priority, exchange] = parts;
			if (!/^\d+$/.test(priority)) return 'invalid MX priority';
			if (!isDomain(exchange)) return 'invalid MX exchange';
			break;
		}
		case 'PTR':
			if (rec.value === '') break; // NODATA
			if (!isDomain(rec.value)) return 'invalid domain';
			break;
		case 'SRV': {
			if (rec.value === '') break; // NODATA
			const parts = rec.value.trim().split(/\s+/);
			if (parts.length !== 4) return 'invalid SRV value';
			const [priority, weight, port, target] = parts;
			if (![priority, weight, port].every((p) => /^\d+$/.test(p))) return 'invalid SRV numbers';
			if (!isDomain(target)) return 'invalid SRV target';
			break;
		}
		case 'TXT':
			if (rec.value === '') break; // NODATA
			break;
		case 'HTTPS':
		case 'SVCB': {
			if (rec.value === '') break; // NODATA
			const parts = rec.value.trim().split(/\s+/);
			if (parts.length < 2) return 'invalid value';
			const priority = parts.shift()!;
			if (!/^\d+$/.test(priority)) return 'invalid priority';
			const target = parts.shift()!;
			if (target !== '.' && !isDomain(target)) return 'invalid target';
			for (const param of parts) {
				if (param === 'no-default-alpn') {
					continue;
				} else if (param.startsWith('alpn=')) {
					const raw = stripQuotes(param.slice(5));
					const tokens = raw.split(',');
					if (tokens.length === 0 || !tokens.every((t) => /^[A-Za-z0-9._-]+$/.test(t))) {
						return 'invalid alpn';
					}
				} else if (param.startsWith('port=')) {
					if (!/^\d+$/.test(param.slice(5))) return 'invalid port';
				} else if (param.startsWith('ipv4hint=')) {
					const ips = param.slice(9).split(',');
					if (
						ips.length === 0 ||
						!ips.every((ip) => ipaddr.isValid(ip) && ipaddr.parse(ip).kind() === 'ipv4')
					) {
						return 'invalid ipv4hint';
					}
				} else if (param.startsWith('ipv6hint=')) {
					const ips = param.slice(9).split(',');
					if (
						ips.length === 0 ||
						!ips.every((ip) => ipaddr.isValid(ip) && ipaddr.parse(ip).kind() === 'ipv6')
					) {
						return 'invalid ipv6hint';
					}
				} else {
					return 'invalid parameter';
				}
			}
			break;
		}
		case 'REFUSED':
		case 'NXDOMAIN':
			// value must be empty (global) or a valid DNS RR type name (scoped to that query type)
			if (rec.value !== '' && !DNS_RR_TYPES.includes(rec.value as DNSRRType)) {
				return 'scope must be empty or a valid DNS record type';
			}
			break;
	}
	return null;
}
