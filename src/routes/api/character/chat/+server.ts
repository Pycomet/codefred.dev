import { json } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { parseTurns, toMessages, turnPolicy, visitorMessages } from '$lib/server/character/conversation';
import { replyText } from '$lib/server/character/chat';
import { allowChat } from '$lib/server/character/ratelimit';
import type { RequestHandler } from './$types';

export const prerender = false;

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	if (env.CHARACTER_ENABLED !== 'true') return new Response('Not found', { status: 404 });
	if (!allowChat(getClientAddress())) return json({ message: 'Too many messages. Try again in a few minutes.' }, { status: 429 });

	const parsed = parseTurns(await request.json().catch(() => null));
	if (!parsed.ok) return json({ message: parsed.message }, { status: parsed.status });

	const policy = turnPolicy(visitorMessages(parsed.turns));
	if (policy === 'closed') return json({ closed: true }, { status: 409 });

	const chunks = replyText(toMessages(parsed.turns), request.signal)[Symbol.asyncIterator]();
	// Read the first chunk before answering, so a failure before any text becomes a 502
	let first: IteratorResult<string>;
	try {
		first = await chunks.next();
	} catch (e) {
		console.error('[character] chat failed', e);
		return json({ message: 'The character is unavailable right now.' }, { status: 502 });
	}

	const encoder = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		start(controller) {
			if (!first.done) controller.enqueue(encoder.encode(first.value));
			if (first.done) controller.close();
		},
		async pull(controller) {
			try {
				const next = await chunks.next();
				if (next.done) controller.close();
				else controller.enqueue(encoder.encode(next.value));
			} catch (e) {
				console.error('[character] stream failed', e);
				controller.close();
			}
		},
		cancel() {
			chunks.return?.();
		}
	});
	return new Response(body, {
		headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-character-turn': policy }
	});
};
