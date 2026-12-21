import { describe, expect, it } from 'vitest';
import { createSentenceSplitter } from './sentences';

const run = (chunks: string[]) => {
	const s = createSentenceSplitter();
	return [...chunks.flatMap((c) => s.push(c)), ...s.flush()];
};

describe('sentence splitter', () => {
	it('returns sentences as they finish, even when a number is split across chunks', () => {
		expect(run(['I cut it from $60k to $4.', '8k a month. Want the', ' details?'])).toEqual([
			'I cut it from $60k to $4.8k a month.',
			'Want the details?'
		]);
	});
	it('holds an unfinished sentence until flush', () => {
		const s = createSentenceSplitter();
		expect(s.push('Latency fell to 0.8s')).toEqual([]);
		expect(s.flush()).toEqual(['Latency fell to 0.8s']);
	});
	it('keeps abbreviations, decimals and URLs whole', () => {
		expect(run(['Cached answers, e.g. repeats, took 0.8s. See https://codefred.dev/work/cost-reduction. Thanks!'])).toEqual([
			'Cached answers, e.g. repeats, took 0.8s.',
			'See https://codefred.dev/work/cost-reduction.',
			'Thanks!'
		]);
	});
	it('ignores empty input', () => expect(run(['', '  '])).toEqual([]));
});
