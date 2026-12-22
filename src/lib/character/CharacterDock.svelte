<script lang="ts">
	// The floating AI agent on every page: the orb is the "Talk to Codefred" button, and the
	// conversation opens as a card above it. A CSS glow stands in until the 3D agent loads
	// (on idle on desktop, on the first scroll or tap on phones); without WebGL the glow stays.
	import { afterNavigate } from '$app/navigation';
	import { onMount, tick, type Component } from 'svelte';
	import { levelToMouth, readLevel } from './lipsync';
	import type { Agent, Mood } from './agent';

	type PanelProps = {
		audio: AudioContext | null;
		analyser: AnalyserNode | undefined;
		onclose: () => void;
		onmood: (m: Mood) => void;
	};

	let Panel: Component<PanelProps> | undefined = $state();
	let open = $state(false);
	let loading = $state(false);
	let ready = $state(false);
	let hover = $state(false);
	let mood: Mood = $state('idle');
	let audio: AudioContext | null = $state.raw(null);
	let analyser: AnalyserNode | undefined = $state.raw();
	let button: HTMLButtonElement | undefined = $state();
	let canvas: HTMLCanvasElement | undefined = $state();
	let agent: Agent | undefined;
	let levelRaf = 0;

	// Hovering the orb with the panel closed makes it look up and listen
	$effect(() => agent?.setMood(open ? mood : hover ? 'listening' : 'idle'));

	// Read the voice level only while it talks
	$effect(() => {
		cancelAnimationFrame(levelRaf);
		if (mood !== 'talking' || !analyser || !agent) return agent?.setLevel(0);
		const a = agent;
		const node = analyser;
		const buffer = new Float32Array(node.fftSize);
		let w = 0;
		const tickLevel = () => {
			levelRaf = requestAnimationFrame(tickLevel);
			w = levelToMouth(readLevel(node, buffer), w);
			a.setLevel(w);
		};
		tickLevel();
	});

	let loadStarted = false;
	async function loadAgent() {
		if (loadStarted || !canvas) return;
		loadStarted = true;
		try {
			const { createAgent } = await import('./agent');
			agent = createAgent(canvas, { still: matchMedia('(prefers-reduced-motion: reduce)').matches });
			agent.setMood(open ? mood : 'idle');
			ready = true;
		} catch (e) {
			console.info('[character] keeping the CSS agent:', (e as Error).message);
		}
	}

	async function openPanel() {
		if (open) return close();
		// Created inside the click, so browsers allow the voice to play
		if (!audio && 'AudioContext' in window) {
			audio = new AudioContext();
			analyser = audio.createAnalyser();
			analyser.connect(audio.destination);
		}
		void audio?.resume();
		loading = true;
		void loadAgent();
		Panel ??= (await import('./CharacterPanel.svelte')).default as Component<PanelProps>;
		loading = false;
		open = true;
	}

	async function close() {
		open = false;
		mood = 'idle';
		await tick();
		button?.focus();
	}

	afterNavigate(({ type, from, to }) => {
		// Leaving the page stops the voice; a same-page hash link (the skip link) doesn't
		if (type !== 'enter' && from?.url.pathname !== to?.url.pathname) open = false;
	});

	const onPointer = (e: PointerEvent) => {
		if (!agent || !button) return;
		const r = button.getBoundingClientRect();
		const scale = 420;
		agent.setPointer((e.clientX - (r.left + r.width / 2)) / scale, -(e.clientY - (r.top + r.height / 2)) / scale);
	};

	// Browser only (onMount never runs during server rendering), so cleanup lives here too
	onMount(() => {
		addEventListener('pointermove', onPointer, { passive: true });
		const first = () => {
			removeEventListener('scroll', first);
			removeEventListener('touchstart', first);
			void loadAgent();
		};
		let idle: number | undefined;
		if (matchMedia('(min-width: 768px)').matches) {
			idle = 'requestIdleCallback' in window ? requestIdleCallback(loadAgent, { timeout: 3000 }) : (setTimeout(loadAgent, 1500) as unknown as number);
		} else {
			addEventListener('scroll', first, { passive: true, once: true });
			addEventListener('touchstart', first, { passive: true, once: true });
		}
		return () => {
			if (idle !== undefined) ('cancelIdleCallback' in window ? cancelIdleCallback(idle) : clearTimeout(idle));
			removeEventListener('scroll', first);
			removeEventListener('touchstart', first);
			removeEventListener('pointermove', onPointer);
			cancelAnimationFrame(levelRaf);
			agent?.destroy();
			void audio?.close();
		};
	});
</script>

<div class="dock" class:open>
	{#if open && Panel}
		<Panel {audio} {analyser} onclose={close} onmood={(m) => (mood = m)} />
	{/if}
	<button
		bind:this={button}
		type="button"
		class="launcher"
		data-character-launcher
		aria-haspopup="dialog"
		aria-expanded={open}
		disabled={loading}
		onclick={openPanel}
		onpointerenter={() => (hover = true)}
		onpointerleave={() => (hover = false)}
		><span class="label">Talk to Codefred</span><span class="orb" class:ready aria-hidden="true">
			<span class="glow"></span>
			<canvas bind:this={canvas}></canvas>
		</span></button
	>
</div>

<style>
	.dock {
		--orb: 7rem;
		position: fixed;
		z-index: 30;
		right: 1rem;
		bottom: 1rem;
	}
	.dock.open {
		--orb: 10rem;
		z-index: 50;
	}
	.launcher {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 999px;
	}
	.label {
		border: 1px solid rgb(var(--line));
		border-radius: 999px;
		padding: 0.45rem 0.9rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: rgb(var(--ink));
		background: rgb(var(--canvas) / 0.9);
		backdrop-filter: blur(6px);
		transition: color 0.2s ease;
	}
	.launcher:hover .label {
		color: rgb(var(--accent));
	}
	/* With the conversation open the orb speaks for itself; the name stays for screen readers */
	.dock.open .label {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	.orb {
		position: relative;
		display: block;
		width: var(--orb);
		height: var(--orb);
		transition:
			width 0.5s cubic-bezier(0.2, 0.7, 0.2, 1),
			height 0.5s cubic-bezier(0.2, 0.7, 0.2, 1);
		animation: bob 5s ease-in-out infinite;
	}
	.orb canvas {
		position: absolute;
		inset: -18%;
		width: 136%;
		height: 136%;
		opacity: 0;
		transition: opacity 0.8s ease;
	}
	.orb.ready canvas {
		opacity: 1;
	}
	/* Stand-in until the 3D agent is drawn (and the whole agent without WebGL) */
	.glow {
		position: absolute;
		inset: 16%;
		border-radius: 50%;
		background:
			radial-gradient(circle at 35% 30%, rgb(255 255 255 / 0.5), transparent 42%),
			radial-gradient(circle, rgb(var(--accent)) 0%, rgb(var(--accent) / 0.8) 58%, rgb(var(--accent) / 0) 72%);
		box-shadow: 0 0 40px 6px rgb(var(--accent) / 0.3);
		transition: opacity 0.8s ease;
	}
	.orb.ready .glow {
		opacity: 0;
	}
	.launcher:focus-visible {
		outline-offset: 6px;
	}
	.launcher:disabled {
		cursor: progress;
	}
	@keyframes bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-6px);
		}
	}
	@media (max-width: 767px) {
		.dock {
			--orb: 5rem;
			right: 0.5rem;
			bottom: 0.5rem;
		}
		.dock.open {
			--orb: 6rem;
		}
	}
	/* Also still when the agent found this device too slow to animate */
	.orb:global(:has(canvas[data-still])) {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.orb {
			animation: none;
			transition: none;
		}
	}
</style>
