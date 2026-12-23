import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({
	env: { DEEPINFRA_API_KEY: 'test-key', CHARACTER_VOICE: 'hexgrad/Kokoro-82M:am_michael' }
}));

import { SpeechError, synthesize } from './tts';

afterEach(() => vi.unstubAllGlobals());

describe('synthesize', () => {
	it('sends the text to the configured voice and returns audio', async () => {
		const audio = new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'audio/mpeg' } });
		const fetchMock = vi.fn(async () => audio);
		vi.stubGlobal('fetch', fetchMock);

		const res = await synthesize('Hello there.');

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe('https://api.deepinfra.com/v1/openai/audio/speech');
		expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
		expect(JSON.parse(init.body as string)).toMatchObject({
			model: 'hexgrad/Kokoro-82M',
			voice: 'am_michael',
			input: 'Hello there.',
			response_format: 'mp3'
		});
		expect(res).toBe(audio);
	});

	it('throws SpeechError on a 429', async () => {
		vi.stubGlobal('fetch', vi.fn(async () => new Response('slow down', { status: 429 })));
		await expect(synthesize('Hi.')).rejects.toBeInstanceOf(SpeechError);
		await expect(synthesize('Hi.')).rejects.toMatchObject({ status: 429 });
	});
});
