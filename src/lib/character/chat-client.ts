// Browser side of a conversation turn: posts the conversation, streams the reply text,
// and hands complete sentences to the speech queue.
import { createSentenceSplitter } from './sentences';
import type { Turn, TurnState } from './types';

interface Handlers {
	onText(delta: string): void;
	onSentence(sentence: string): void;
	onTurnState(state: TurnState): void;
}

export async function sendTurn(turns: Turn[], h: Handlers, signal: AbortSignal): Promise<{ closed: boolean }> {
	const res = await fetch('/api/character/chat', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ turns }),
		signal
	});
	if (res.status === 409) return { closed: true };
	if (res.status === 429) throw new Error("You've sent a lot of messages. Try again in a few minutes.");
	if (!res.ok || !res.body) {
		const message = ((await res.json().catch(() => null)) as { message?: string } | null)?.message;
		throw new Error(message ?? "I can't answer right now. You can still book a call.");
	}
	h.onTurnState(res.headers.get('x-character-turn') === 'closing' ? 'closing' : 'open');

	const splitter = createSentenceSplitter();
	const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
	for (let r = await reader.read(); !r.done; r = await reader.read()) {
		h.onText(r.value);
		splitter.push(r.value).forEach(h.onSentence);
	}
	splitter.flush().forEach(h.onSentence);
	return { closed: false };
}

export async function fetchSpeech(text: string, signal: AbortSignal): Promise<ArrayBuffer> {
	const res = await fetch('/api/character/speech', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ text }),
		signal
	});
	if (!res.ok) throw new Error(`speech ${res.status}`);
	return res.arrayBuffer();
}
