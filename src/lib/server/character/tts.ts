// Text to speech for the talking character, via Deep Infra (Vercel Marketplace integration,
// which sets DEEPINFRA_API_KEY). Kokoro-82M costs $0.99 per million characters (Dec 2026).
// CHARACTER_VOICE is "model:voice"; swap it to change the stock voice without a code change.
import { env } from '$env/dynamic/private';

const ENDPOINT = 'https://api.deepinfra.com/v1/openai/audio/speech';
const DEFAULT_VOICE = 'hexgrad/Kokoro-82M:am_michael';

export class SpeechError extends Error {
	constructor(public status: number) {
		super(`Speech request failed with ${status}`);
	}
}

/** Speak `text`; resolves to the upstream response, whose body is MP3 audio */
export async function synthesize(text: string, opts: { signal?: AbortSignal } = {}): Promise<Response> {
	const [model, voice] = (env.CHARACTER_VOICE || DEFAULT_VOICE).split(':');
	const res = await fetch(ENDPOINT, {
		method: 'POST',
		headers: { Authorization: `Bearer ${env.DEEPINFRA_API_KEY}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({ model, voice, input: text, response_format: 'mp3' }),
		signal: opts.signal
	});
	if (!res.ok) throw new SpeechError(res.status);
	return res;
}
