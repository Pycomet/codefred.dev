<script lang="ts">
	// The conversation with the talking character: captions (always on), the spoken reply,
	// starters, the text box and Book a call. Loaded only when the launcher is clicked.
	import { onDestroy, onMount, tick } from 'svelte';
	import { site } from '$lib/config/site';
	import CharacterStage from './CharacterStage.svelte';
	import { track } from '$lib/analytics';
	import { fetchSpeech, sendTurn } from './chat-client';
	import { createSpeechQueue } from './speech-queue';
	import { createPlayer } from './audio-player';
	import { MAX_MESSAGE_CHARS, type Turn } from './types';
	import type { Mood } from './avatar';

	let { audio, onclose }: { audio: AudioContext | null; onclose: () => void } = $props();

	const starters = ['What have you built?', 'How did you cut that OpenAI bill?', 'How does the cost audit work?'];

	let turns: Turn[] = $state([]);
	let draft = $state('');
	let reply = $state('');
	let busy = $state(false);
	let closed = $state(false);
	let muted = $state(false);
	let error = $state('');
	let mood: Mood = $state('idle');
	let input: HTMLInputElement | undefined = $state();
	let log: HTMLOListElement | undefined = $state();
	let bookButton: HTMLAnchorElement | undefined = $state();

	// Audio path: every reply sentence -> gain -> speakers, with an analyser the character reads
	const analyser = audio?.createAnalyser();
	if (audio && analyser) analyser.connect(audio.destination);

	let controller: AbortController | undefined;
	let queue: ReturnType<typeof createSpeechQueue> | undefined;

	const player = audio && analyser ? createPlayer(audio, analyser) : undefined;
	const play = async (buffer: ArrayBuffer) => {
		if (!player || muted) return;
		mood = 'talking';
		await player.play(buffer);
	};

	/** Silence the voice now: the sentence playing and everything queued */
	function hush() {
		queue?.stop();
		player?.stop();
	}

	function stopSpeaking() {
		controller?.abort();
		hush();
	}

	async function ask(text: string) {
		const content = text.trim();
		if (!content || busy || closed) return;
		if (content.length > MAX_MESSAGE_CHARS) {
			error = `Keep it under ${MAX_MESSAGE_CHARS} characters.`;
			return;
		}
		stopSpeaking();
		error = '';
		draft = '';
		turns = [...turns, { role: 'user', content }];
		reply = '';
		busy = true;
		mood = 'thinking';
		track('character_question', { n: turns.filter((t) => t.role === 'user').length });

		controller = new AbortController();
		const speech = createSpeechQueue({ fetchAudio: fetchSpeech, play });
		queue = speech;
		let speechFailed = false;
		speech.onError(() => {
			if (!speechFailed) error = 'I lost my voice for a second. The text is below.';
			speechFailed = true;
		});

		let closing = false;
		try {
			const result = await sendTurn(
				turns,
				{
					onText: (d) => (reply += d),
					// No voice requests when muted or when this browser can't play audio
					onSentence: (s) => !muted && player && speech.add(s),
					onTurnState: (s) => (closing = s === 'closing')
				},
				controller.signal
			);
			if (result.closed) closing = true;
			else turns = [...turns, { role: 'assistant', content: reply }];
		} catch (e) {
			if (!controller.signal.aborted) error = (e as Error).message;
			turns = turns.slice(0, -1);
		} finally {
			reply = '';
			busy = false;
			speech.end();
		}
		if (closing) {
			closed = true;
			await tick();
			bookButton?.focus();
		}
		await speech.done;
		if (queue === speech) mood = closed ? 'idle' : 'listening';
	}

	$effect(() => {
		// Keep the newest caption in view
		turns.length;
		reply;
		log?.scrollTo({ top: log.scrollHeight });
	});

	onMount(() => {
		input?.focus();
		track('character_open');
	});
	onDestroy(() => {
		stopSpeaking();
		analyser?.disconnect();
	});
</script>

<div
	class="panel"
	role="dialog"
	aria-labelledby="character-title"
	tabindex="-1"
	onkeydown={(e) => e.key === 'Escape' && onclose()}
>
	<div class="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
		<p id="character-title" class="font-medium">Talk to Codefred</p>
		<div class="flex items-center gap-1">
			<button
				type="button"
				class="icon-btn"
				aria-pressed={muted}
				onclick={() => {
					muted = !muted;
					if (muted) hush();
				}}>{muted ? 'Unmute' : 'Mute'}</button
			>
			<button type="button" class="icon-btn" onclick={onclose} aria-label="Close">✕</button>
		</div>
	</div>

	<div class="stage" data-mood={mood}>
		<CharacterStage {mood} {analyser} />
	</div>
	<p class="px-4 pt-2 text-xs text-ink-subtle">AI voice of Codefred</p>

	<ol bind:this={log} class="log" aria-live="polite" aria-busy={busy} aria-label="Conversation">
		{#if !turns.length && !reply}
			<li class="text-ink-muted">Ask me about my work, a case study, or the AI cost audit.</li>
		{/if}
		{#each turns as t}
			<li class={t.role === 'user' ? 'mine' : ''}><span class="sr-only">{t.role === 'user' ? 'You' : 'Codefred'}: </span>{t.content}</li>
		{/each}
		{#if reply}
			<li><span class="sr-only">Codefred: </span>{reply}</li>
		{:else if busy}
			<li class="text-ink-subtle">Thinking...</li>
		{/if}
	</ol>

	{#if error}
		<p class="px-4 pb-1 text-sm text-cost" role="status">{error}</p>
	{/if}

	<div class="border-t border-line p-4">
		{#if closed}
			<p class="text-sm text-ink-muted">Thanks for talking. Book a call and we'll look at your system together.</p>
		{:else}
			{#if !turns.length}
				<div class="mb-3 flex flex-wrap gap-2">
					{#each starters as s}
						<button type="button" class="starter" disabled={busy} onclick={() => ask(s)}>{s}</button>
					{/each}
				</div>
			{/if}
			<form
				class="flex gap-2"
				onsubmit={(e) => {
					e.preventDefault();
					ask(draft);
				}}
			>
				<label for="character-input" class="sr-only">Your message</label>
				<input
					id="character-input"
					bind:this={input}
					bind:value={draft}
					maxlength={MAX_MESSAGE_CHARS}
					disabled={busy}
					autocomplete="off"
					placeholder="Ask me anything about my work"
					class="min-h-11 flex-1 rounded border border-line bg-canvas px-3 text-sm"
				/>
				<button type="submit" class="btn-quiet" disabled={busy || !draft.trim()}>Send</button>
			</form>
		{/if}
		<a
			bind:this={bookButton}
			href={site.booking.url}
			class="btn-primary mt-3 w-full"
			target="_blank"
			rel="noopener"
			data-track="book"
			data-track-from="character">Book a call</a
		>
	</div>
</div>

<style>
	.panel {
		position: fixed;
		z-index: 50;
		right: 1rem;
		bottom: 1rem;
		display: flex;
		width: 24rem;
		max-height: min(40rem, calc(100svh - 6rem));
		flex-direction: column;
		overflow: hidden;
		border: 1px solid rgb(var(--line));
		border-radius: 0.5rem;
		background: rgb(var(--canvas));
		box-shadow: 0 20px 50px -20px rgb(0 0 0 / 0.35);
	}
	@media (max-width: 767px) {
		.panel {
			right: 0;
			bottom: 0;
			left: 0;
			width: auto;
			max-height: 85svh;
			border-radius: 0.75rem 0.75rem 0 0;
		}
	}
	.stage {
		position: relative;
		display: flex;
		/* Shrinks on short screens so the Book a call button always fits */
		height: clamp(7rem, 26svh, 13rem);
		flex: none;
		align-items: center;
		justify-content: center;
		background: rgb(var(--surface));
	}
	.log {
		min-height: 3rem;
		flex: 1;
		overflow-y: auto;
		padding: 0.75rem 1rem;
		font-size: 0.9375rem;
		line-height: 1.55;
	}
	.log li + li {
		margin-top: 0.6rem;
	}
	.log .mine {
		color: rgb(var(--ink-muted));
		text-align: right;
	}
	.icon-btn {
		min-height: 2.75rem;
		min-width: 2.75rem;
		border-radius: 0.375rem;
		padding: 0 0.6rem;
		font-size: 0.8125rem;
		color: rgb(var(--ink-muted));
	}
	.icon-btn:hover {
		color: rgb(var(--ink));
	}
	.starter {
		min-height: 2.75rem;
		border: 1px solid rgb(var(--line));
		border-radius: 0.375rem;
		padding: 0.4rem 0.7rem;
		font-size: 0.8125rem;
		text-align: left;
	}
	.starter:enabled:hover {
		border-color: rgb(var(--ink-subtle));
	}
</style>
