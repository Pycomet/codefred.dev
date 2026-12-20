<script lang="ts">
	// Hero 3D scene: a loose cloud of points (the expensive AI problem) settles into three
	// tidy orbits (the efficient system), and only about a third stay lit, as in the lead case
	// study. Decorative only: desktop-only, loaded after the page is idle, paused offscreen.
	// Without JS or WebGL the portrait stands alone; with reduced motion it draws one still frame.
	import { onMount } from 'svelte';

	let host: HTMLDivElement;
	let ready = $state(false);

	onMount(() => {
		// Phones skip the scene entirely (and never download three.js)
		if (!matchMedia('(min-width: 768px)').matches) return;

		let disposed = false;
		let cleanup = () => {};
		const idle = (cb: () => void) =>
			'requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 2500 }) : setTimeout(cb, 1200);
		idle(async () => {
			if (disposed) return;
			const { startOrbit } = await import('./orbit-scene');
			if (disposed) return;
			cleanup = startOrbit(host, () => (ready = true));
		});
		return () => {
			disposed = true;
			cleanup();
		};
	});

</script>

<div bind:this={host} class="orbit" class:ready aria-hidden="true"></div>

<style>
	.orbit {
		position: absolute;
		inset: -6rem;
		pointer-events: none;
		opacity: 0;
		transition: opacity 0.8s ease;
	}
	.orbit.ready {
		opacity: 1;
	}
	.orbit :global(canvas) {
		width: 100%;
		height: 100%;
		display: block;
	}
	@media (max-width: 767px) {
		.orbit {
			display: none;
		}
	}
</style>
