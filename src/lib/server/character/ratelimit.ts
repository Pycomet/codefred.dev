// Per-visitor limits for the character endpoints, sliding 10-minute windows: 20 chat requests,
// and a separate, larger budget for voice (each reply is several sentences).
// In memory, so it holds per server instance only: good enough while the feature is
// Preview-only; phase 2 replaces it with a shared limiter before Production.
const WINDOW_MS = 10 * 60_000;

export function createLimiter(limit = 20) {
	const hits = new Map<string, number[]>();
	return (key: string, now = Date.now()): boolean => {
		const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
		if (recent.length >= limit) {
			hits.set(key, recent);
			return false;
		}
		recent.push(now);
		hits.set(key, recent);
		return true;
	};
}

export const allowChat = createLimiter(20);
export const allowSpeech = createLimiter(80);
