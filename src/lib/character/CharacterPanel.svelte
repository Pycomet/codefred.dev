<script lang="ts">
	// The conversation with the talking character: captions (always on), the spoken reply,
	// starters, the text box and Book a call. Loaded only when the launcher is clicked.
	import { onDestroy, onMount, tick } from 'svelte';
	import { site } from '$lib/config/site';
	import { track } from '$lib/analytics';
	import { fetchSpeech, sendTurn } from './chat-client';
	import { createSpeechQueue } from './speech-queue';
	import { createPlayer } from './audio-player';
	import { revealWords } from './captions';
	import { browserRecognition, createDictation } from './dictation';
	import { MAX_MESSAGE_CHARS, type Turn } from './types';
	import type { Mood } from './agent-shape';

	let {
		audio,
		analyser,
		onclose,
		onmood
	}: {
		audio: AudioContext | null;
		analyser: AnalyserNode | undefined;
		onclose: () => void;
		onmood: (m: Mood) => void;
	} = $props();

	const starters = ['What have you built?', 'How did you cut that OpenAI bill?', 'How does the cost audit work?'];

	let turns: Turn[] = $state([]);
	let draft = $state('');
	let reply = $state('');
	let busy = $state(false);
	let closed = $state(false);
	let muted = $state(false);
	let error = $state('');
	let mood: Mood = $state('listening');
	$effect(() => onmood(mood));
	let input: HTMLInputElement | undefined = $state();
	let log: HTMLOListElement | undefined = $state();
	let bookButton: HTMLAnchorElement | undefined = $state();

	let controller: AbortController | undefined;
	let queue: ReturnType<typeof createSpeechQueue> | undefined;

	const player = audio && analyser ? createPlayer(audio, analyser) : undefined;

	// Captions in step with the voice: sentences already spoken, plus the words of the one
	// being spoken so far, timed against the audio clock. While `voicing` is false (muted, no
	// audio, or the voice was cut off) the caption is simply the full text.
	let voicing = $state(false);
	let liveTurn = $state(-1); // index of the assistant turn still being spoken
	let spoken = $state('');
	let partial = $state('');
	let captionRaf = 0;
	const caption = $derived((spoken + partial).trim());

	const play = async (buffer: ArrayBuffer, text: string) => {
		if (!player || muted || !audio) return void (spoken += text + ' ');
		mood = 'talking';
		const ctx = audio;
		await player.play(buffer, (duration) => {
			const startAt = ctx.currentTime;
			const step = () => {
				partial = revealWords(text, (ctx.currentTime - startAt) / Math.max(duration, 0.1));
				captionRaf = requestAnimationFrame(step);
			};
			cancelAnimationFrame(captionRaf);
			step();
		});
		cancelAnimationFrame(captionRaf);
		partial = '';
		spoken += text + ' ';
	};

	function endVoicing() {
		cancelAnimationFrame(captionRaf);
		voicing = false;
		liveTurn = -1;
		partial = '';
	}

	/** Silence the voice now: the sentence playing and everything queued */
	function hush() {
		queue?.stop();
		player?.stop();
		endVoicing();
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
		spoken = '';
		partial = '';
		voicing = !muted && Boolean(player);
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
		// A sentence with no audio shows straight away, at its turn
		speech.onSkip((text) => (spoken += text + ' '));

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
			else {
				turns = [...turns, { role: 'assistant', content: reply }];
				if (voicing) liveTurn = turns.length - 1;
			}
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
		if (queue === speech) {
			endVoicing();
			mood = closed ? 'idle' : 'listening';
		}
	}

	$effect(() => {
		// Keep the newest caption in view
		turns.length;
		reply;
		caption;
		log?.scrollTo({ top: log.scrollHeight });
	});

	// Talking to the agent (browser speech recognition, where the browser has it)
	let listening = $state(false);
	const dictation = createDictation(browserRecognition(), {
		onInterim: (text) => (draft = text),
		onFinal: (text) => ask(text),
		onError: (message) => (error = message),
		onEnd: () => (listening = false)
	});
	function toggleMic() {
		if (listening) return dictation.stop();
		hush(); // talking over the agent stops it, like interrupting someone
		error = '';
		draft = '';
		listening = true;
		mood = 'listening';
		dictation.start();
	}

	onMount(() => {
		input?.focus();
		track('character_open');
	});
	onDestroy(() => {
		dictation.cancel();
		stopSpeaking();
		onmood('idle');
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

	<p class="px-4 pt-2 text-xs text-ink-subtle">AI voice of Codefred</p>

	<!-- Busy while a reply streams or is spoken, so screen readers read each reply once, whole -->
	<ol bind:this={log} class="log" aria-live="polite" aria-busy={busy || voicing} aria-label="Conversation">
		{#if !turns.length && !reply}
			<li class="text-ink-muted">Ask me about my work, a case study, or the AI cost audit.</li>
		{/if}
		{#each turns as t, i}
			<li class={t.role === 'user' ? 'mine' : ''}>
				<span class="sr-only">{t.role === 'user' ? 'You' : 'Codefred'}: </span>{i === liveTurn && voicing ? caption : t.content}
			</li>
		{/each}
		{#if busy && voicing ? caption : reply}
			<li><span class="sr-only">Codefred: </span>{voicing ? caption : reply}</li>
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
					placeholder={listening ? 'Listening...' : 'Ask me anything about my work'}
					class="min-h-11 flex-1 rounded border border-line bg-canvas px-3 text-sm"
				/>
				{#if dictation.supported}
					<button
						type="button"
						class="mic"
						class:on={listening}
						aria-label="Talk"
						aria-pressed={listening}
						disabled={busy}
						title="Speak your question. Your browser turns it into text (Chrome sends the audio to Google to do that)."
						onclick={toggleMic}
						><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"
							><path fill="currentColor" d="M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2Z"
							/></svg
						></button
					>
				{/if}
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
		bottom: calc(var(--orb, 7rem) + 1.75rem);
		display: flex;
		width: 24rem;
		max-height: min(34rem, calc(100svh - var(--orb, 7rem) - 7rem));
		flex-direction: column;
		overflow: hidden;
		border: 1px solid rgb(var(--line));
		border-radius: 0.5rem;
		background: rgb(var(--canvas));
		box-shadow: 0 20px 50px -20px rgb(0 0 0 / 0.35);
	}
	@media (max-width: 767px) {
		.panel {
			right: 0.5rem;
			left: 0.5rem;
			width: auto;
			max-height: calc(100svh - var(--orb, 5rem) - 6rem);
		}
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
	.mic {
		display: inline-flex;
		min-height: 2.75rem;
		min-width: 2.75rem;
		align-items: center;
		justify-content: center;
		border: 1px solid rgb(var(--line));
		border-radius: 0.375rem;
		color: rgb(var(--ink-muted));
	}
	.mic:enabled:hover {
		color: rgb(var(--ink));
	}
	.mic.on {
		border-color: rgb(var(--accent));
		color: rgb(var(--accent-ink));
		background: rgb(var(--accent));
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
