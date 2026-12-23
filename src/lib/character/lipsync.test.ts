import { describe, expect, it } from 'vitest';
import { levelToMouth } from './lipsync';

const settle = (rms: number, frames = 20) => {
	let w = 0;
	for (let i = 0; i < frames; i++) w = levelToMouth(rms, w);
	return w;
};

describe('levelToMouth', () => {
	it('keeps the mouth shut below the noise floor', () => expect(settle(0.01)).toBe(0));
	it('opens fully for loud speech', () => expect(settle(0.5)).toBeCloseTo(1, 3));
	it('rises step by step rather than jumping', () => {
		const a = levelToMouth(0.3, 0);
		expect(a).toBeGreaterThan(0);
		expect(a).toBeLessThan(levelToMouth(0.3, a));
	});
	it('stays within 0-1', () => {
		for (const rms of [-1, 0, 0.1, 2, 50]) {
			const w = settle(rms);
			expect(w).toBeGreaterThanOrEqual(0);
			expect(w).toBeLessThanOrEqual(1);
		}
	});
});
