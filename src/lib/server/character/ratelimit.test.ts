import { describe, expect, it } from 'vitest';
import { createLimiter } from './ratelimit';

describe('rate limiter', () => {
	it('allows 20 requests per 10 minutes, refuses the 21st, then allows again', () => {
		const allow = createLimiter();
		const t0 = 1_000_000;
		for (let i = 0; i < 20; i++) expect(allow('ip', t0 + i)).toBe(true);
		expect(allow('ip', t0 + 100)).toBe(false);
		expect(allow('other', t0 + 100)).toBe(true);
		expect(allow('ip', t0 + 10 * 60_000 + 50)).toBe(true);
	});
});
