<script lang="ts">
	import { onMount } from 'svelte';
	import SEO from '$components/SEO.svelte';
	import Result from '$components/work/Result.svelte';
	import BookCall from '$components/BookCall.svelte';
	import { site } from '$lib/config/site';
	import type { Area } from '$lib/content/case-studies';
	import { portrait } from '$lib/data/photos';
	import { testimonials } from '$lib/data/testimonials';
	import { audit, auditPrice } from '$lib/data/offer';
	import { generatePersonSchema } from '$lib/utils/structured-data';

	let { data } = $props();
	const story = $derived(data.story);

	const services: { area: Area; title: string; line: string }[] = [
		{ area: 'ai-cost', title: 'AI cost optimisation', line: 'Caching, model routing and leaner prompts for LLM bills that grow faster than users.' },
		{ area: 'agents', title: 'Agents and LLM pipelines', line: 'Evaluation harnesses first, then faster, cheaper, multilingual agents and RAG.' },
		{ area: 'computer-vision', title: 'Computer vision', line: 'Real-time detection on edge devices that keeps working when the network does not.' },
		{ area: 'full-stack', title: 'Full-stack product builds', line: 'Python and TypeScript products from first commit to production.' }
	];

	// The fix, beat by beat, from the cost-reduction case study
	const fixes = [
		{ name: 'Cache', line: '35% of requests answered from a semantic cache, in under 20ms.' },
		{
			name: 'Route',
			line: 'A small classifier sends each request to the cheapest model that can handle it: a local Mistral-7B, a mid-tier model, or GPT-4 for the hardest few percent.'
		},
		{ name: 'Trim', line: 'Structured outputs cut the average response length by 40%.' }
	];

	// "$60k/mo" -> 60, for the counter
	const amount = (s: string) => Number(s.match(/[\d.]+/)?.[0] ?? 0);

	const person = generatePersonSchema({
		name: site.name,
		url: site.url,
		image: `${site.url}${portrait.src}`,
		jobTitle: 'AI engineer',
		email: site.email,
		socialLinks: Object.values(site.social).map((s) => s.url)
	});

	// The story: scroll drives the chapters and the 3D scene (src/lib/story)
	let root: HTMLDivElement;
	let host: HTMLDivElement;
	let sceneReady = $state(false);
	let controller: { setBeacon(on: boolean): void; destroy(): void } | undefined;
	onMount(() => {
		let stopped = false;
		import('$lib/story/story').then(({ startStoryPage }) => {
			if (stopped) return;
			controller = startStoryPage(root, { host, onSceneReady: () => (sceneReady = true) });
		});
		return () => {
			stopped = true;
			controller?.destroy();
		};
	});
	// The closing chapter raises "your project" while Book a call is hovered or focused
	const onBook = (e: Event) =>
		controller?.setBeacon(!!(e.target as Element | null)?.closest?.('[data-track="book"]'));
</script>

<SEO
	title="Codefred: AI engineer who cuts LLM costs and ships production AI"
	description="Senior AI engineer, 8+ years. Cut a FinTech's OpenAI bill 92%, halved worst-case LLM agent conversations, real-time computer vision on 50+ cameras. Book a call."
	canonical={site.url}
/>

<svelte:head>
	{@html `<script type="application/ld+json">${person}<\/script>`}
</svelte:head>

<!-- The 3D scene: fixed behind every chapter. Decorative; the page reads the same without it -->
<div class="scene" class:ready={sceneReady} aria-hidden="true">
	<div bind:this={host} class="scene-canvas"></div>
	<div class="scene-scrim"></div>
</div>

<div bind:this={root} class="relative z-10">
	<!-- 0. Hero -->
	<section data-chapter="0" class="wrap flex min-h-[calc(100svh-4rem)] flex-col justify-center py-16">
		<div class="max-w-2xl">
			<h1 class="text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
				I turn expensive AI problems into efficient systems.
			</h1>
			<p class="mt-8 max-w-xl text-lg text-ink-muted sm:text-xl">
				AI engineer, 8+ years in production. I cut LLM costs, speed up agents and ship computer vision that holds up.
			</p>
			<div class="mt-10 flex flex-wrap gap-3">
				<a href="/book" class="btn-primary" data-track="book" data-track-from="hero">Book a call</a>
				<a href="/work" class="btn-quiet bg-canvas/60" data-track="work" data-track-from="hero">See case studies</a>
			</div>
		</div>
		<p class="scroll-cue mt-16 font-mono text-xs uppercase tracking-[0.2em] text-ink-subtle" aria-hidden="true">
			Scroll: how a $60k bill became $4.8k
		</p>
	</section>

	<!-- 1. The problem -->
	<section data-chapter="1" class="wrap flex min-h-[110svh] items-center py-24" aria-labelledby="problem-h">
		<div class="max-w-xl">
			<p class="chapter-label">01 / The problem</p>
			<h2 id="problem-h" data-heading="story" data-words class="story-h">Every request went to the biggest model.</h2>
			<p data-reveal class="copy mt-6 text-ink-muted">{story.client}: {story.problem}</p>
			<p data-reveal class="mt-10">
				<span class="block font-mono text-6xl font-medium tracking-tight text-cost sm:text-7xl">{story.result.before}</span>
				<span class="mt-2 block text-sm text-ink-muted">{story.result.label}, and climbing</span>
			</p>
		</div>
	</section>

	<!-- 2. The fix: pinned while the scene runs cache, route, trim -->
	<section data-chapter="2" class="relative h-[320svh]" aria-labelledby="fix-h">
		<div class="sticky top-16 flex h-[calc(100svh-4rem)] items-center">
			<div class="wrap">
				<div class="max-w-xl">
					<p class="chapter-label">02 / The fix</p>
					<h2 id="fix-h" data-heading="story" class="story-h">Three changes. No rewrite.</h2>
					<ol class="mt-8 space-y-6">
						{#each fixes as fix, i}
							<li data-step={i} class="step grid grid-cols-[2.5rem_1fr] gap-x-3">
								<span class="pt-0.5 font-mono text-sm text-accent">0{i + 1}</span>
								<span>
									<span class="block font-medium">{fix.name}</span>
									<span class="mt-1 block text-ink-muted">{fix.line}</span>
								</span>
							</li>
						{/each}
					</ol>
					<p class="mt-10 border-t border-line pt-6">
						<span
							data-counter
							data-from={amount(story.result.before)}
							data-to={amount(story.result.after)}
							data-unit="k/mo"
							aria-hidden="true"
							class="counter block font-mono text-5xl font-medium tracking-tight sm:text-6xl">{story.result.before}</span
						>
						<span class="mt-2 block text-sm text-ink-muted"
							>{story.result.label}: {story.result.before} to {story.result.after}</span
						>
					</p>
				</div>
			</div>
		</div>
	</section>

	<!-- 3. Results -->
	<section data-chapter="3" class="wrap py-24 sm:py-32" aria-labelledby="proof">
		<p class="chapter-label">03 / The result</p>
		<h2 id="proof" data-heading="story" data-words class="story-h max-w-3xl">
			{story.result.after}, down from {story.result.before}, in {story.timeline}.
		</h2>
		<p data-reveal class="copy mt-6 max-w-xl text-ink-muted">{story.outcome} The same approach, on other problems:</p>
		<ul
			data-reveal
			class="mt-12 grid gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-[1.4fr_1fr] md:grid-rows-2"
		>
			{#each data.proof as study, i}
				<li class="bg-canvas/90 backdrop-blur-sm {i === 0 ? 'md:row-span-2' : ''}">
					<a
						href="/work/{study.slug}"
						class="group flex h-full flex-col justify-between gap-6 {i === 0 ? 'p-6 md:p-10' : 'p-6'}"
					>
						<Result result={study.result} size={i === 0 ? 'xl' : 'md'} stacked accent />
						<p class="flex flex-wrap items-baseline justify-between gap-2 text-sm">
							<span class="text-ink-muted">{study.client}</span>
							<span class="text-ink-subtle transition-colors group-hover:text-accent group-focus-visible:text-accent"
								>Read case study <span aria-hidden="true">→</span></span
							>
						</p>
					</a>
				</li>
			{/each}
		</ul>
		<p class="mt-4 text-sm"><a href="/work" class="link">All case studies</a></p>
	</section>

	<!-- 4. What I do -->
	<section data-chapter="4" class="wrap py-24 sm:py-32" aria-labelledby="services">
		<p class="chapter-label">04 / What I do</p>
		<h2 id="services" data-heading="story" data-words class="story-h max-w-2xl">
			The same thinking, wherever AI gets expensive.
		</h2>
		<ul class="mt-10 max-w-3xl divide-y divide-line border-y border-line">
			{#each services as s}
				<li data-reveal>
					<a
						href={data.usedAreas.includes(s.area) ? `/work?area=${s.area}` : '/work#builds'}
						class="group grid gap-1 py-6 sm:grid-cols-[15rem_1fr_auto] sm:items-baseline sm:gap-8"
					>
						<h3 class="text-lg font-medium group-hover:text-accent">{s.title}</h3>
						<p class="copy text-ink-muted">{s.line}</p>
						<span aria-hidden="true" class="hidden text-ink-subtle transition-transform group-hover:translate-x-1 group-hover:text-accent sm:inline">→</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>

	<!-- 5. About and what people say -->
	<section data-chapter="5" class="wrap py-24 sm:py-32" aria-labelledby="about-h">
		<p class="chapter-label">05 / Who</p>
		<div class="grid items-center gap-8 sm:grid-cols-[14rem_1fr] sm:gap-12">
			<img
				data-reveal
				src={portrait.src}
				srcset={portrait.srcset}
				sizes="(min-width: 640px) 14rem, 60vw"
				width={portrait.width}
				height={portrait.height}
				alt={portrait.alt}
				loading="lazy"
				decoding="async"
				class="aspect-square w-48 rounded object-cover sm:w-full"
			/>
			<div class="max-w-prose">
				<h2 id="about-h" data-heading="story" data-words class="story-h">Mechanical engineer turned AI engineer</h2>
				<p data-reveal class="copy mt-4 text-ink-muted">
					Eight years of remote work for teams in the US, Canada and Australia. These days I build AI systems and make
					videos about the work.
				</p>
				<p class="mt-4 flex flex-wrap gap-x-6 gap-y-2">
					<a href="/about" class="link">More about me</a>
					<a href={site.cv} class="link" download data-track="cv" data-track-from="home-about">CV (PDF)</a>
				</p>
			</div>
		</div>
		<div class="mt-20 max-w-3xl space-y-12">
			<h3 class="sr-only">What people say</h3>
			{#each testimonials as t, i}
				<figure data-reveal>
					<blockquote class="{i === 0 ? 'text-xl md:text-2xl' : 'text-lg'} leading-relaxed text-ink">“{t.quote}”</blockquote>
					<figcaption class="mt-4 text-sm">
						<span class="font-medium">{t.name}</span><span class="text-ink-muted">, {t.role}</span>
						<a href={t.source.url} class="link ml-2" target="_blank" rel="noopener">{t.source.label}</a>
					</figcaption>
				</figure>
			{/each}
		</div>
	</section>

	<!-- 6. Your project: Book a call raises one bright column in the scene -->
	<section
		data-chapter="6"
		class="wrap flex min-h-[90svh] flex-col justify-center py-24"
		aria-labelledby="audit-h"
		onpointerover={onBook}
		onpointerout={() => controller?.setBeacon(false)}
		onfocusin={onBook}
		onfocusout={() => controller?.setBeacon(false)}
	>
		<p class="chapter-label">06 / Your project</p>
		<div class="max-w-2xl">
			<h2 id="audit-h" data-heading="story" data-words class="story-h">Start with an {audit.name}.</h2>
			<p data-reveal class="copy mt-6 text-ink-muted">{audit.summary}</p>
			<ul data-reveal class="mt-6 grid gap-x-8 gap-y-2 sm:grid-cols-2">
				{#each audit.includes.slice(0, 4) as item}
					<li class="flex gap-2"><span aria-hidden="true" class="text-accent">→</span>{item.title}</li>
				{/each}
			</ul>
			<p data-reveal class="mt-6 text-sm text-ink-muted">
				{audit.duration}, {auditPrice().charAt(0).toLowerCase() + auditPrice().slice(1)}.
				<a href={audit.href} class="link ml-1" data-track="audit" data-track-from="home-closing">What the audit includes</a>
			</p>
		</div>
		<div data-reveal class="mt-10 max-w-2xl">
			<BookCall
				variant="panel"
				from="home-closing"
				heading="Is an AI system costing you too much?"
				body="Tell me what you're building. In {site.booking.minutes} minutes you'll know whether the audit would pay for itself."
			/>
		</div>
	</section>
</div>

<style>
	/* The scene and its scrim: fixed behind the page, faded in once the canvas is drawn */
	.scene {
		position: fixed;
		inset: 0;
		z-index: 0;
		pointer-events: none;
		opacity: 0;
		transition: opacity 1.2s ease;
	}
	.scene.ready {
		opacity: 1;
	}
	.scene-canvas {
		position: absolute;
		inset: 0;
	}
	.scene-canvas :global(canvas) {
		width: 100%;
		height: 100%;
		display: block;
	}
	/* Keeps text readable: solid page colour under the text column, clear over the scene */
	.scene-scrim {
		position: absolute;
		inset: 0;
		background: linear-gradient(
			90deg,
			rgb(var(--canvas)) 0%,
			rgb(var(--canvas) / 0.92) 30%,
			rgb(var(--canvas) / 0.45) 50%,
			rgb(var(--canvas) / 0) 66%
		);
	}
	@media (max-width: 767px) {
		.scene-scrim {
			background: rgb(var(--canvas) / 0.72);
		}
	}

	.chapter-label {
		margin-bottom: 1.25rem;
		font-family: 'Geist Mono', ui-monospace, monospace;
		font-size: 0.75rem;
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: rgb(var(--accent));
	}
	.story-h {
		font-size: clamp(2rem, 4.6vw, 3.5rem);
		line-height: 1.05;
		font-weight: 600;
		letter-spacing: -0.025em;
	}

	/* Fix steps: the current and past steps light up as the scene runs them */
	.step {
		transition:
			opacity 0.5s ease,
			transform 0.5s ease;
	}
	:global(.step[data-active='false']) {
		opacity: 0.35;
	}
	:global(.step[data-active='true']) {
		transform: translateX(0.25rem);
	}
	.counter {
		color: rgb(var(--cost));
		transition: color 0.8s ease;
	}
	:global(.counter[data-state='after']) {
		color: rgb(var(--accent));
	}

	.scroll-cue::after {
		content: '';
		display: block;
		margin-top: 0.75rem;
		width: 1px;
		height: 3rem;
		background: linear-gradient(rgb(var(--ink-subtle)), transparent);
		animation: cue 2.4s ease-in-out infinite;
		transform-origin: top;
	}
	@keyframes cue {
		0%,
		100% {
			transform: scaleY(0.3);
		}
		50% {
			transform: scaleY(1);
		}
	}

	/* Scroll-in reveals (added by story.ts only for content that starts offscreen) */
	:global([data-reveal='pending']) {
		opacity: 0;
		transform: perspective(1000px) rotateX(-14deg) translateY(2.5rem);
		transform-origin: 50% 0%;
	}
	:global([data-reveal='shown']) {
		transition:
			opacity 0.8s ease,
			transform 1s cubic-bezier(0.2, 0.7, 0.2, 1);
	}
	:global([data-reveal] .word) {
		display: inline-block;
	}
	:global([data-reveal='pending']:has(.word)) {
		opacity: 1;
		transform: none;
	}
	:global([data-reveal='pending'] .word) {
		opacity: 0;
		transform: translateY(0.7em) rotateX(-70deg);
		transform-origin: 50% 100%;
	}
	:global([data-reveal='shown'] .word) {
		transition:
			opacity 0.6s ease calc(var(--i) * 70ms),
			transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) calc(var(--i) * 70ms);
	}

	@media (prefers-reduced-motion: reduce) {
		.scroll-cue::after {
			animation: none;
		}
	}
</style>
