<script lang="ts">
	// Full-width 3D band under the hero: LLM spend as a field of columns that an optimisation
	// pass flattens (scene in cost-field.ts). Decorative only: desktop-only, loaded after the
	// page is idle, paused offscreen. Without JS or WebGL the band is empty space; with reduced
	// motion it draws one still frame of the settled field.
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
			const { startCostField } = await import('./cost-field');
			if (disposed) return;
			cleanup = startCostField(host, () => (ready = true));
		});
		return () => {
			disposed = true;
			cleanup();
		};
	});

</script>

<div bind:this={host} class="field" class:ready aria-hidden="true"></div>

<style>
	.field {
		position: absolute;
		inset: 0;
		pointer-events: none;
		opacity: 0;
		transition: opacity 1s ease;
	}
	.field.ready {
		opacity: 1;
	}
	.field :global(canvas) {
		width: 100%;
		height: 100%;
		display: block;
	}
</style>
