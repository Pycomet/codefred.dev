import { describe, expect, it } from 'vitest';
import { revealWords } from './captions';

const s = 'I cut the bill from $60k to $4.8k a month.';

describe('revealWords', () => {
	it('shows nothing before the sentence starts', () => expect(revealWords(s, 0)).toBe(''));
	it('shows the whole sentence once it has been spoken', () => expect(revealWords(s, 1)).toBe(s));
	it('shows whole words only, about in proportion to the time spoken', () => {
		const half = revealWords(s, 0.5);
		expect(s.startsWith(half)).toBe(true);
		expect(half.endsWith(' ')).toBe(false);
		expect(half.length).toBeGreaterThan(s.length * 0.3);
		expect(half.length).toBeLessThan(s.length * 0.7);
	});
	it('never goes backwards as time moves on', () => {
		let prev = 0;
		for (let f = 0; f <= 1.0001; f += 0.05) {
			const n = revealWords(s, f).length;
			expect(n).toBeGreaterThanOrEqual(prev);
			prev = n;
		}
	});
	it('treats out-of-range time as before or after', () => {
		expect(revealWords(s, -1)).toBe('');
		expect(revealWords(s, 3)).toBe(s);
	});
});
