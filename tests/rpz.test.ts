import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRpz } from '../src/domain/rpz';

test('generateRpz emits standard header with SOA refresh 300 and NS localhost.', () => {
	const out = generateRpz([], 1700000001);
	assert.equal(
		out,
		[
			'$TTL 60',
			'@ IN SOA localhost. root.localhost. 1700000001 300 60 604800 60',
			'@ IN NS localhost.'
		].join('\n') + '\n'
	);
});

test('generateRpz strips trailing dots on owners and ensures trailing dots on CNAME/MX/SRV/PTR targets', () => {
	const out = generateRpz(
		[
			{ name: 'Alias.Example.COM.', type: 'CNAME', value: 'target.example.com' },
			{ name: 'mail.example.com', type: 'MX', value: '10 mx.example.com' },
			{ name: '_https._tcp.example.com', type: 'SRV', value: '10 5 443 svc.example.com' },
			{ name: '1.2.0.192.in-addr.arpa.', type: 'PTR', value: 'host.example.com' }
		],
		42
	);

	assert.match(out, /^alias\.example\.com IN CNAME target\.example\.com\.$/m);
	assert.match(out, /^mail\.example\.com IN MX 10 mx\.example\.com\.$/m);
	assert.match(out, /^_https\._tcp\.example\.com IN SRV 10 5 443 svc\.example\.com\.$/m);
	assert.match(out, /^1\.2\.0\.192\.in-addr\.arpa IN PTR host\.example\.com\.$/m);
});

test('generateRpz formats HTTPS records with quoted alpn and trailing dot on non-root target', () => {
	const out = generateRpz(
		[
			{ name: 'a.example.com', type: 'HTTPS', value: '1 . alpn=h2,h3 ipv4hint=192.0.2.1' },
			{ name: 'b.example.com', type: 'HTTPS', value: '0 svc.example.com' }
		],
		100
	);

	assert.match(out, /^a\.example\.com IN HTTPS 1 \. alpn="h2,h3" ipv4hint=192\.0\.2\.1$/m);
	assert.match(out, /^b\.example\.com IN HTTPS 0 svc\.example\.com\.$/m);
});

test('generateRpz maps global NXDOMAIN and global REFUSED to CNAME .', () => {
	const out = generateRpz(
		[
			{ name: 'nx.example.com', type: 'NXDOMAIN', value: '' },
			{ name: 'ref.example.com', type: 'REFUSED', value: '' }
		],
		100
	);

	assert.match(out, /^nx\.example\.com IN CNAME \.$/m);
	assert.match(out, /^ref\.example\.com IN CNAME \.$/m);
});

test('generateRpz omits QTYPE-scoped rules with a ; skipped comment when owner has no local data', () => {
	const out = generateRpz(
		[
			{ name: 'only-scoped.example.com', type: 'NXDOMAIN', value: 'AAAA' },
			{ name: 'only-nodata.example.com', type: 'AAAA', value: '' },
			{ name: 'has-local.example.com', type: 'A', value: '192.0.2.1' },
			{ name: 'has-local.example.com', type: 'AAAA', value: '' }
		],
		100
	);

	assert.match(out, /^; skipped only-scoped\.example\.com NXDOMAIN AAAA/m);
	assert.match(out, /^; skipped only-nodata\.example\.com AAAA NODATA/m);
	assert.doesNotMatch(out, /CNAME \*\./);
	assert.match(out, /^has-local\.example\.com IN A 192\.0\.2\.1$/m);
	assert.doesNotMatch(out, /skipped has-local\.example\.com/);
});

test('generateRpz guards against CNAME or global block coexisting with other RRs on same owner', () => {
	const out = generateRpz(
		[
			{ name: 'blocked-and-a.example.com', type: 'A', value: '192.0.2.1' },
			{ name: 'blocked-and-a.example.com', type: 'NXDOMAIN', value: '' },
			{ name: 'cname-and-a.example.com', type: 'A', value: '192.0.2.2' },
			{ name: 'cname-and-a.example.com', type: 'CNAME', value: 'a.target.example.com' },
			{ name: 'cname-and-a.example.com', type: 'CNAME', value: 'b.target.example.com' }
		],
		100
	);

	assert.match(out, /^blocked-and-a\.example\.com IN CNAME \.$/m);
	assert.match(
		out,
		/^; skipped blocked-and-a\.example\.com A 192\.0\.2\.1 \(conflicts with CNAME \.\)$/m
	);
	assert.doesNotMatch(out, /^blocked-and-a\.example\.com IN A /m);

	assert.match(out, /^cname-and-a\.example\.com IN CNAME a\.target\.example\.com\.$/m);
	assert.match(
		out,
		/^; skipped cname-and-a\.example\.com A 192\.0\.2\.2 \(conflicts with CNAME\)$/m
	);
	assert.match(
		out,
		/^; skipped cname-and-a\.example\.com CNAME b\.target\.example\.com \(conflicts with CNAME\)$/m
	);
	assert.doesNotMatch(out, /^cname-and-a\.example\.com IN A /m);
});

test('generateRpz sorts deterministically and deduplicates identical records', () => {
	const out = generateRpz(
		[
			{ name: 'z.example.com', type: 'A', value: '192.0.2.2' },
			{ name: 'a.example.com', type: 'AAAA', value: '2001:db8::1' },
			{ name: 'a.example.com', type: 'A', value: '192.0.2.1' },
			{ name: 'a.example.com', type: 'A', value: '192.0.2.1' }
		],
		100
	);

	const bodyLines = out.trim().split('\n').slice(4);
	assert.deepEqual(bodyLines, [
		'a.example.com IN A 192.0.2.1',
		'a.example.com IN AAAA 2001:db8::1',
		'z.example.com IN A 192.0.2.2'
	]);
});
