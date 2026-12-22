import { describe, expect, it } from 'vitest';
import { blendMood, eyeOffset, ripple, shellPoints, tooSlow } from './agent-shape';

describe('shellPoints', () => {
	const pts = shellPoints(400);
	it('returns the requested number of unit vectors', () => {
		expect(pts).toHaveLength(400);
		for (const [x, y, z] of pts) expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6);
	});
	it('spreads them evenly (no two points nearly touching)', () => {
		let min = Infinity;
		for (let i = 0; i < pts.length; i++)
			for (let j = i + 1; j < pts.length; j++) min = Math.min(min, Math.hypot(...pts[i].map((v, k) => v - pts[j][k])));
		expect(min).toBeGreaterThan(1.2 / Math.sqrt(400));
	});
});

describe('ripple', () => {
	it('is zero in silence', () => expect(ripple(0, 0.3, 1.7)).toBe(0));
	it('grows with the voice level', () => expect(ripple(0.8, 0.3, 1.7)).toBeGreaterThan(ripple(0.3, 0.3, 1.7)));
	it('never pushes a cube out more than 0.35', () => {
		for (const y of [-1, -0.5, 0, 0.5, 1]) for (const t of [0, 0.4, 2.2]) expect(ripple(1, y, t)).toBeLessThanOrEqual(0.35);
	});
});

describe('blendMood', () => {
	it('moves weights toward the target mood and keeps them summing to 1', () => {
		const start = { idle: 1, listening: 0, thinking: 0, talking: 0 };
		const next = blendMood(start, 'thinking', 0.25);
		expect(next.thinking).toBeCloseTo(0.25);
		expect(next.idle).toBeCloseTo(0.75);
		expect(Object.values(next).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
	});
	it('reaches the target after enough steps', () => {
		let w = { idle: 1, listening: 0, thinking: 0, talking: 0 };
		for (let i = 0; i < 60; i++) w = blendMood(w, 'talking', 0.2);
		expect(w.talking).toBeCloseTo(1, 3);
	});
});

describe('eyeOffset', () => {
	it('looks toward the pointer within limits', () => {
		const [x, y] = eyeOffset(1, -1);
		expect(x).toBeGreaterThan(0);
		expect(y).toBeLessThan(0);
		expect(Math.abs(x)).toBeLessThanOrEqual(0.12);
		expect(Math.abs(eyeOffset(50, 50)[0])).toBeLessThanOrEqual(0.12);
	});
	it('looks straight ahead with no pointer', () => expect(eyeOffset(0, 0)).toEqual([0, 0]));
});

describe('tooSlow', () => {
	it('is undecided until a second of frames has been measured', () => expect(tooSlow([16, 16, 17])).toBe(false));
	it('flags a device averaging under 20 fps', () => expect(tooSlow(Array(20).fill(80))).toBe(true));
	it('keeps animating on a smooth device', () => expect(tooSlow(Array(70).fill(16.7))).toBe(false));
});
