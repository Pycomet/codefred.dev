// Streams the character's reply from Claude as plain text chunks.
import Anthropic from '@anthropic-ai/sdk';
import { env } from '$env/dynamic/private';
import { SYSTEM_PROMPT } from './prompt';

const REFUSAL_LINE = "I can't help with that one. Let's talk on a call instead.";

export type ReplySource = (messages: Anthropic.MessageParam[], signal: AbortSignal) => AsyncIterable<string>;

let client: Anthropic | undefined;

const claude: ReplySource = async function* (messages, signal) {
	// SvelteKit keeps .env values out of process.env, where the SDK would look by default
	client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
	const stream = client.messages.stream(
		{
			model: 'claude-opus-5-5',
			max_tokens: 1024,
			output_config: { effort: 'low' },
			system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
			messages
		},
		{ signal }
	);
	for await (const event of stream) {
		if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') yield event.delta.text;
	}
	const final = await stream.finalMessage();
	if (final.stop_reason === 'refusal') yield REFUSAL_LINE;
	const u = final.usage;
	console.info('[character]', {
		input: u.input_tokens,
		cache_read: u.cache_read_input_tokens,
		cache_write: u.cache_creation_input_tokens,
		output: u.output_tokens,
		stop: final.stop_reason
	});
};

let source: ReplySource = claude;

/** Test seam: replace where replies come from */
export const setReplySource = (next: ReplySource) => (source = next);

export const replyText = (messages: Anthropic.MessageParam[], signal: AbortSignal) => source(messages, signal);
