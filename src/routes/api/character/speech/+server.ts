import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { SpeechError, synthesize } from '$lib/server/character/tts';
import { allowSpeech } from '$lib/server/character/ratelimit';
import type { RequestHandler } from './$types';

export const prerender = false;

const MAX_SPEECH_CHARS = 400;

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	if (env.CHARACTER_ENABLED !== 'true') return new Response('Not found', { status: 404 });
	if (!allowSpeech(getClientAddress())) return json({ message: 'Too many requests.' }, { status: 429 });

	const text = ((await request.json().catch(() => null)) as { text?: unknown } | null)?.text;
	if (typeof text !== 'string' || !text.trim() || text.length > MAX_SPEECH_CHARS)
		return json({ message: `Send 1-${MAX_SPEECH_CHARS} characters of text.` }, { status: 400 });

	try {
		const audio = await synthesize(text, { signal: request.signal });
		return new Response(audio.body, {
			headers: { 'content-type': audio.headers.get('content-type') ?? 'audio/mpeg', 'cache-control': 'no-store' }
		});
	} catch (e) {
		console.error('[character] speech failed', e instanceof SpeechError ? e.status : e);
		return json({ message: 'Speech is unavailable right now.' }, { status: 502 });
	}
};
