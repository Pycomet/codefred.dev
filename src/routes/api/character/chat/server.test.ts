import { beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ CHARACTER_ENABLED: 'true' }) as Record<string, string>);
vi.mock('$env/dynamic/private', () => ({ env }));
vi.mock('$lib/server/character/tts', () => ({
	SpeechError: class extends Error {},
	synthesize: async () => new Response(new Uint8Array([1]), { headers: { 'content-type': 'audio/mpeg' } })
}));

import { POST } from './+server';
import { POST as SPEECH } from '../speech/+server';
import { setReplySource } from '$lib/server/character/chat';
import type { Turn } from '$lib/character/types';

const event = (turns: Turn[], ip = '1.1.1.1') =>
	({
		request: new Request('http://x/api/character/chat', { method: 'POST', body: JSON.stringify({ turns }) }),
		getClientAddress: () => ip
	}) as unknown as Parameters<typeof POST>[0];

const visitor = (n: number): Turn[] =>
	Array.from({ length: n * 2 - 1 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'hi' }) as Turn);

describe('POST /api/character/chat', () => {
	let calls = 0;
	beforeEach(() => {
		env.CHARACTER_ENABLED = 'true';
		calls = 0;
		setReplySource(async function* () {
			calls++;
			yield 'Hello ';
			yield 'there.';
		});
	});

	it('returns 404 when disabled', async () => {
		env.CHARACTER_ENABLED = 'false';
		expect((await POST(event(visitor(1)))).status).toBe(404);
	});

	it('returns 409 on a sixth visitor message without calling Claude', async () => {
		const res = await POST(event(visitor(6), '2.2.2.2'));
		expect(res.status).toBe(409);
		expect(calls).toBe(0);
	});

	it('streams the reply text and reports the turn state', async () => {
		const res = await POST(event(visitor(5), '3.3.3.3'));
		expect(res.status).toBe(200);
		expect(res.headers.get('x-character-turn')).toBe('closing');
		expect(await res.text()).toBe('Hello there.');
	});

	it('returns 413 for a long message', async () => {
		const res = await POST(event([{ role: 'user', content: 'x'.repeat(501) }], '4.4.4.4'));
		expect(res.status).toBe(413);
	});

	it('voice requests do not use up the chat budget', async () => {
		const ip = '5.5.5.5';
		for (let i = 0; i < 40; i++) {
			const speech = { request: new Request('http://x', { method: 'POST', body: JSON.stringify({ text: 'Hi.' }) }), getClientAddress: () => ip };
			expect((await SPEECH(speech as unknown as Parameters<typeof SPEECH>[0])).status).toBe(200);
		}
		expect((await POST(event(visitor(1), ip))).status).toBe(200);
	});
});
