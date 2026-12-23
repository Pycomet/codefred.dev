import { describe, expect, it } from 'vitest';
import { parseTurns, toMessages, turnPolicy } from './conversation';
import { CLOSING_INSTRUCTION } from './prompt';
import type { Turn } from '$lib/character/types';

const convo = (n: number): Turn[] =>
	Array.from({ length: n * 2 - 1 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }) as Turn);

describe('turnPolicy', () => {
	it('keeps the first four visitor messages open', () => expect(turnPolicy(4)).toBe('open'));
	it('closes on the fifth', () => expect(turnPolicy(5)).toBe('closing'));
	it('refuses a sixth', () => expect(turnPolicy(6)).toBe('closed'));
});

describe('parseTurns', () => {
	it('accepts a valid conversation', () => {
		expect(parseTurns({ turns: convo(2) })).toEqual({ ok: true, turns: convo(2) });
	});
	it('accepts a long assistant reply', () => {
		const turns = [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'x'.repeat(1500) }, { role: 'user', content: 'and?' }];
		expect(parseTurns({ turns })).toMatchObject({ ok: true });
	});
	it('rejects an assistant reply over 2000 characters with 413', () => {
		const turns = [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'x'.repeat(2001) }, { role: 'user', content: 'and?' }];
		expect(parseTurns({ turns })).toMatchObject({ ok: false, status: 413 });
	});
	it('rejects a message over 500 characters with 413', () => {
		expect(parseTurns({ turns: [{ role: 'user', content: 'x'.repeat(501) }] })).toMatchObject({ ok: false, status: 413 });
	});
	it.each([
		['a non-array', { turns: 'hi' }],
		['an empty array', { turns: [] }],
		['a first turn that is not the visitor', { turns: [{ role: 'assistant', content: 'hi' }] }],
		['an unknown role', { turns: [{ role: 'system', content: 'hi' }] }],
		['a non-string content', { turns: [{ role: 'user', content: 5 }] }],
		['a conversation that does not end with the visitor', { turns: convo(1).concat({ role: 'assistant', content: 'x' }) }]
	])('rejects %s with 400', (_, body) => {
		expect(parseTurns(body)).toMatchObject({ ok: false, status: 400 });
	});
});

describe('toMessages', () => {
	it('adds no system message before the fifth visitor message', () => {
		expect(toMessages(convo(4)).some((m) => (m.role as string) === 'system')).toBe(false);
	});
	it('appends the closing instruction after the fifth visitor message', () => {
		const messages = toMessages(convo(5));
		expect(messages.at(-1)).toEqual({ role: 'system', content: CLOSING_INSTRUCTION });
		expect(messages.at(-2)?.role).toBe('user');
	});
});
