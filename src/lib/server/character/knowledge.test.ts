import { describe, expect, it } from 'vitest';
import { buildKnowledge } from './knowledge';
import { caseStudies } from '$lib/content/case-studies';

describe('buildKnowledge', () => {
	const brief = buildKnowledge();

	it('includes every published case study with its result line and URL', () => {
		for (const { meta } of caseStudies) {
			expect(brief).toContain(meta.title);
			expect(brief).toContain(`${meta.result.before} -> ${meta.result.after}`);
			expect(brief).toContain(`https://codefred.dev/work/${meta.slug}`);
		}
	});

	it('quotes the audit price and length from offer.ts', () => {
		expect(brief).toContain('from $2,500');
		expect(brief).toContain('2 weeks');
		expect(brief).toContain('https://codefred.dev/audit');
	});

	it('lists the sections in order', () => {
		const order = ['## About', '## Experience', '## Services', '## Case studies', '## AI cost audit', '## Testimonials', '## Links'];
		const at = order.map((h) => brief.indexOf(h));
		expect(at.every((i) => i >= 0)).toBe(true);
		expect([...at].sort((a, b) => a - b)).toEqual(at);
	});

	it('never contains the legal name', () => {
		expect(brief).not.toMatch(/Alfred|Emmanuel/);
	});

	it('is byte-identical across calls', () => {
		expect(buildKnowledge()).toBe(brief);
	});
});
