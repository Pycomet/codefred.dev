import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendTurn } from './chat-client';

const streamOf = (chunks: string[]) =>
	new ReadableStream<Uint8Array>({
		start(c) {
			for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch));
			c.close();
		}
	});

const handlers = () => ({ onText: vi.fn(), onSentence: vi.fn(), onTurnState: vi.fn() });
afterEach(() => vi.unstubAllGlobals());

describe('sendTurn', () => {
	it('forwards text, whole sentences and the turn state', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response(streamOf(['Hi there. I cut', ' costs.']), { headers: { 'x-character-turn': 'closing' } }))
		);
		const h = handlers();
		const result = await sendTurn([{ role: 'user', content: 'hi' }], h, new AbortController().signal);
		expect(h.onText.mock.calls.map((c) => c[0]).join('')).toBe('Hi there. I cut costs.');
		expect(h.onSentence.mock.calls.map((c) => c[0])).toEqual(['Hi there.', 'I cut costs.']);
		expect(h.onTurnState).toHaveBeenCalledWith('closing');
		expect(result).toEqual({ closed: false });
	});

	it('returns closed on 409', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => Response.json({ closed: true }, { status: 409 })));
		expect(await sendTurn([{ role: 'user', content: 'hi' }], handlers(), new AbortController().signal)).toEqual({ closed: true });
	});

	it('rejects on 429 with a message about waiting', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => Response.json({ message: 'x' }, { status: 429 })));
		await expect(sendTurn([{ role: 'user', content: 'hi' }], handlers(), new AbortController().signal)).rejects.toThrow(
			/few minutes/
		);
	});
});
