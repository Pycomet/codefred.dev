// Validates a conversation from the browser and applies the "ends with Book a call" rule.
import type Anthropic from '@anthropic-ai/sdk';
import { MAX_MESSAGE_CHARS, MAX_REPLY_CHARS, MAX_VISITOR_MESSAGES, type Turn } from '$lib/character/types';
import { CLOSING_INSTRUCTION } from './prompt';

type Parsed = { ok: true; turns: Turn[] } | { ok: false; status: 400 | 413; message: string };

const bad = (message: string): Parsed => ({ ok: false, status: 400, message });

export function parseTurns(body: unknown): Parsed {
	const turns = (body as { turns?: unknown } | null)?.turns;
	if (!Array.isArray(turns) || turns.length === 0) return bad('Send at least one message.');
	for (const [i, t] of turns.entries()) {
		const { role, content } = (t ?? {}) as Record<string, unknown>;
		if (role !== (i % 2 === 0 ? 'user' : 'assistant')) return bad('Messages must alternate, starting with yours.');
		if (typeof content !== 'string' || !content.trim()) return bad('Each message needs some text.');
		const limit = role === 'user' ? MAX_MESSAGE_CHARS : MAX_REPLY_CHARS;
		if (content.length > limit)
			return { ok: false, status: 413, message: `Keep messages under ${MAX_MESSAGE_CHARS} characters.` };
	}
	if (turns.length % 2 === 0) return bad('The last message must be yours.');
	return { ok: true, turns: turns.map((t: Turn) => ({ role: t.role, content: t.content })) };
}

export function turnPolicy(userTurns: number): 'open' | 'closing' | 'closed' {
	if (userTurns < MAX_VISITOR_MESSAGES) return 'open';
	return userTurns === MAX_VISITOR_MESSAGES ? 'closing' : 'closed';
}

export const visitorMessages = (turns: Turn[]) => turns.filter((t) => t.role === 'user').length;

export function toMessages(turns: Turn[]): Anthropic.MessageParam[] {
	const messages: Anthropic.MessageParam[] = turns.map((t) => ({ role: t.role, content: t.content }));
	if (turnPolicy(visitorMessages(turns)) === 'closing') messages.push({ role: 'system', content: CLOSING_INSTRUCTION });
	return messages;
}
