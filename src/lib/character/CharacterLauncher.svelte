<script lang="ts">
	// "Talk to Codefred": the only part of the character on the page at load. Clicking it loads
	// the panel, three.js, three-vrm and the model; closing or navigating away tears them down.
	import { afterNavigate } from '$app/navigation';
	import { tick, type Component } from 'svelte';

	type PanelProps = { audio: AudioContext | null; onclose: () => void };
	let Panel: Component<PanelProps> | undefined = $state();
	let open = $state(false);
	let loading = $state(false);
	let audio: AudioContext | null = $state.raw(null);
	let button: HTMLButtonElement | undefined = $state();

	async function openPanel() {
		// Created inside the click, so browsers allow the voice to play
		audio ??= 'AudioContext' in window ? new AudioContext() : null;
		void audio?.resume();
		loading = true;
		Panel ??= (await import('./CharacterPanel.svelte')).default as Component<PanelProps>;
		loading = false;
		open = true;
	}

	async function close() {
		open = false;
		await tick();
		button?.focus();
	}

	// Leaving the page stops the voice and frees the character
	afterNavigate(({ type }) => {
		if (type !== 'enter') open = false;
	});
</script>

{#if open && Panel}
	<Panel {audio} onclose={close} />
{:else}
	<button
		bind:this={button}
		type="button"
		class="launcher"
		data-character-launcher
		onclick={openPanel}
		disabled={loading}
		aria-haspopup="dialog">{loading ? 'Loading...' : 'Talk to Codefred'}</button
	>
{/if}

<style>
	.launcher {
		position: fixed;
		z-index: 30;
		right: 1rem;
		bottom: 1rem;
		min-height: 2.75rem;
		border-radius: 999px;
		padding: 0.6rem 1.1rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: rgb(var(--accent-ink));
		background: rgb(var(--accent));
		box-shadow: 0 10px 30px -10px rgb(0 0 0 / 0.4);
		transition: transform 0.15s ease;
	}
	.launcher:hover {
		transform: translateY(-2px);
	}
	@media (prefers-reduced-motion: reduce) {
		.launcher:hover {
			transform: none;
		}
	}
</style>
