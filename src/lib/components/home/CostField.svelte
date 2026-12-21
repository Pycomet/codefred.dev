<script lang="ts">
	// 3D field of LLM spend that an optimisation pass flattens (scene in cost-field.ts). Used
	// under the hero and, settled, in the closing panel. Decorative only: desktop-only, loaded
	// after the page is idle, paused offscreen. Without JS or WebGL it is empty space; with
	// reduced motion it draws one still frame of the settled field.
	import { onMount } from 'svelte';
	import type { Field, FieldOptions } from './cost-field';

	let { beacon = false, ...opts }: FieldOptions & { beacon?: boolean } = $props();

	let host: HTMLDivElement;
	let ready = $state(false);
	let field: Field | undefined = $state();
	$effect(() => field?.setBeacon(beacon));

	onMount(() => {
		// Phones skip the scene entirely (and never download three.js)
		if (!matchMedia('(min-width: 768px)').matches) return;

		let disposed = false;
		const idle = (cb: () => void) =>
			'requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 2500 }) : setTimeout(cb, 1200);
		idle(async () => {
			if (disposed) return;
			const { startCostField } = await import('./cost-field');
			if (disposed) return;
			field = startCostField(host, () => (ready = true), opts);
		});
		return () => {
			disposed = true;
			field?.destroy();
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
