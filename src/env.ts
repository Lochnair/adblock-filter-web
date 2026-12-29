type DenoGlobal = {
	Deno?: {
		env?: {
			get(key: string): string | undefined;
		};
	};
};

export function getEnv(key: string): string | undefined {
	const denoVal = (globalThis as DenoGlobal).Deno?.env?.get(key);
	if (denoVal !== undefined) return denoVal;
	if (typeof process !== 'undefined' && process.env) {
		return process.env[key];
	}
	return undefined;
}

export function requireEnv(key: string): string {
	const val = getEnv(key);
	if (!val) {
		throw new Error(`Missing required environment variable: ${key}`);
	}
	return val;
}
