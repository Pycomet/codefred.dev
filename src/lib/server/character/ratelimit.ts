// Per-visitor limit for the character endpoints: 20 requests per 10 minutes, sliding window.
// In memory, so it holds per server instance only: good enough while the feature is
// Preview-only; phase 2 replaces it with a shared limiter before Production.
const WINDOW_MS = 10 * 60_000;
const LIMIT = 20;

export function createLimiter() {
	const hits = new Map<string, number[]>();
	return (key: string, now = Date.now()): boolean => {
		const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
		if (recent.length >= LIMIT) {
			hits.set(key, recent);
			return false;
		}
		recent.push(now);
		hits.set(key, recent);
		return true;
	};
}

/** Shared by /api/character/chat and /api/character/speech */
export const allow = createLimiter();
