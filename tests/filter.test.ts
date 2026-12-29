import test from 'node:test';
import assert from 'node:assert/strict';
import { generateFilter, toFilter } from '../src/domain/adblock';
import { validateRecord } from '../src/domain/validation';

const records = [
	{ name: 'example.com', type: 'A', value: '1.1.1.1' },
	{ name: 'example.com', type: 'AAAA', value: '::1' }
];

test('toFilter formats A record correctly', () => {
	assert.equal(toFilter(records[0]), 'example.com$dnsrewrite=NOERROR;A;1.1.1.1');
});

test('toFilter REFUSED omits value', () => {
	assert.equal(
		toFilter({ name: 'blocked.com', type: 'REFUSED', value: '' }),
		'blocked.com$dnsrewrite=REFUSED'
	);
});

test('toFilter NXDOMAIN uses double semicolon', () => {
	assert.equal(
		toFilter({ name: 'blocked.com', type: 'NXDOMAIN', value: '' }),
		'blocked.com$dnsrewrite=NXDOMAIN;;'
	);
});

test('toFilter truncates comma-separated HTTPS alpn to first token for AGH compatibility', () => {
	assert.equal(
		toFilter({
			name: 'app.example.com',
			type: 'HTTPS',
			value: '1 . alpn=h2,h3 ipv4hint=192.0.2.1'
		}),
		'app.example.com$dnsrewrite=NOERROR;HTTPS;1 . alpn=h2 ipv4hint=192.0.2.1'
	);
	assert.equal(
		toFilter({
			name: 'app.example.com',
			type: 'HTTPS',
			value: '1 . alpn="h3,h2"'
		}),
		'app.example.com$dnsrewrite=NOERROR;HTTPS;1 . alpn=h3'
	);
});

test('generateFilter groups records and adds exclusion', () => {
	const res = generateFilter(records).split('\n');
	assert.equal(res[0], 'example.com$dnsrewrite=NOERROR;A;1.1.1.1');
	assert.equal(res[1], 'example.com$dnsrewrite=NOERROR;AAAA;::1');
	assert.equal(res[2], '||example.com^$dnstype=~A|~AAAA|~SOA');
});

test('generateFilter REFUSED does not emit dnstype exclusion line', () => {
	const res = generateFilter([{ name: 'blocked.com', type: 'REFUSED', value: '' }]);
	assert.equal(res, 'blocked.com$dnsrewrite=REFUSED');
});

test('generateFilter NXDOMAIN does not emit dnstype exclusion line', () => {
	const res = generateFilter([{ name: 'blocked.com', type: 'NXDOMAIN', value: '' }]);
	assert.equal(res, 'blocked.com$dnsrewrite=NXDOMAIN;;');
});

test('validateRecord accepts comma-separated HTTPS alpn and ipv6hint', () => {
	assert.equal(
		validateRecord({
			name: 'svc.example.com',
			type: 'HTTPS',
			value: '1 . alpn=h2,h3 port=443 ipv4hint=192.0.2.1 ipv6hint=2001:db8::1 no-default-alpn'
		}),
		null
	);
	assert.equal(
		validateRecord({
			name: 'svc.example.com',
			type: 'HTTPS',
			value: '1 . alpn="h2,h3"'
		}),
		null
	);
});
