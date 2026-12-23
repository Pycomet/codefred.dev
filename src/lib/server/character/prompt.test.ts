import { describe, expect, it } from 'vitest';
import { CLOSING_INSTRUCTION, SYSTEM_PROMPT } from './prompt';
import { buildKnowledge } from './knowledge';

describe('SYSTEM_PROMPT', () => {
	it('contains the brief', () => expect(SYSTEM_PROMPT).toContain(buildKnowledge()));
	it('contains the refusal line', () => expect(SYSTEM_PROMPT).toContain("Let's cover that on a call"));
	it('asks for short spoken English without markdown', () => {
		expect(SYSTEM_PROMPT).toMatch(/English/);
		expect(SYSTEM_PROMPT).toMatch(/no markdown/i);
		expect(SYSTEM_PROMPT).toMatch(/1-3 short/);
	});
	it('never contains the legal name', () => expect(SYSTEM_PROMPT).not.toMatch(/Alfred|Emmanuel/));
});

describe('CLOSING_INSTRUCTION', () => {
	it('asks for a booking invitation', () => expect(CLOSING_INSTRUCTION).toMatch(/book a 30-minute call/));
});
