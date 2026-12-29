const TYPE_BADGE_CLASSES: Record<string, string> = {
	A: 'bg-blue-lt',
	AAAA: 'bg-azure-lt',
	CNAME: 'bg-purple-lt',
	PTR: 'bg-indigo-lt',
	MX: 'bg-teal-lt',
	SRV: 'bg-green-lt',
	HTTPS: 'bg-orange-lt',
	SVCB: 'bg-yellow-lt',
	TXT: 'bg-secondary-lt',
	NXDOMAIN: 'bg-red-lt',
	REFUSED: 'bg-red-lt'
};

export function typeBadgeClass(type: string): string {
	return TYPE_BADGE_CLASSES[type] ?? 'bg-secondary-lt';
}
