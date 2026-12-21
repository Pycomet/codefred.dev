<script lang="ts">
	// The 3D character inside the conversation panel. Falls back to the portrait when the
	// .vrm file or WebGL isn't available, so the conversation always works.
	import { onDestroy, onMount } from 'svelte';
	import { portrait } from '$lib/data/photos';
	import { levelToMouth, readLevel } from './lipsync';
	import type { Avatar, Mood } from './avatar';

	let { mood, analyser }: { mood: Mood; analyser: AnalyserNode | undefined } = $props();

	const MODEL_URL = '/character/codefred.vrm';
	let canvas: HTMLCanvasElement | undefined = $state();
	let avatar: Avatar | undefined = $state();
	let failed = $state(false);
	let raf = 0;

	$effect(() => avatar?.setMood(mood));

	onMount(() => {
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		let cancelled = false;
		import('./avatar')
			.then(({ loadAvatar }) => loadAvatar(canvas!, MODEL_URL, { still }))
			.then((a) => {
				if (cancelled) return a.destroy();
				avatar = a;
				if (still || !analyser) return;
				const buffer = new Float32Array(analyser.fftSize);
				let w = 0;
				const tick = () => {
					raf = requestAnimationFrame(tick);
					w = levelToMouth(readLevel(analyser, buffer), w);
					a.setMouth(w);
				};
				tick();
			})
			.catch((e) => {
				console.info('[character] showing the portrait:', (e as Error).message);
				failed = true;
			});
		return () => (cancelled = true);
	});

	onDestroy(() => {
		cancelAnimationFrame(raf);
		avatar?.destroy();
	});
</script>

{#if failed}
	<img src={portrait.src} alt="Codefred" width="160" height="160" class="h-40 w-40 rounded object-cover" />
{:else}
	<canvas bind:this={canvas} class="h-full w-full" aria-hidden="true"></canvas>
	{#if !avatar}
		<p class="absolute text-xs text-ink-subtle" aria-hidden="true">Loading...</p>
	{/if}
{/if}
