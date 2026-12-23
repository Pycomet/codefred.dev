import { describe, expect, it, vi } from 'vitest';

const ctor = vi.hoisted(() => vi.fn<(opts: unknown) => void>());
vi.mock('$env/dynamic/private', () => ({ env: { ANTHROPIC_API_KEY: 'test-key' } }));
vi.mock('@anthropic-ai/sdk', () => ({
	default: class {
		messages = {
			stream: () => ({
				async *[Symbol.asyncIterator]() {
					yield { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hi.' } };
				},
				finalMessage: async () => ({ stop_reason: 'end_turn', usage: {} })
			})
		};
		constructor(opts: unknown) {
			ctor(opts);
		}
	}
}));

import { replyText } from './chat';

describe('replyText', () => {
	it('gives the Claude client the key from the site settings', async () => {
		const out: string[] = [];
		for await (const t of replyText([{ role: 'user', content: 'hi' }], new AbortController().signal)) out.push(t);
		expect(out.join('')).toBe('Hi.');
		expect(ctor).toHaveBeenCalledWith(expect.objectContaining({ apiKey: 'test-key' }));
	});
});
