<script lang="ts">
	import SEO from '$components/SEO.svelte';
	import Result from '$components/work/Result.svelte';
	import CostField from '$components/home/CostField.svelte';
	import { rise, tilt } from '$lib/actions/depth';
	import BookCall from '$components/BookCall.svelte';
	import { site } from '$lib/config/site';
	import type { Area } from '$lib/content/case-studies';
	import { portrait, roadPhotos } from '$lib/data/photos';
	import { testimonials } from '$lib/data/testimonials';
	import { generatePersonSchema } from '$lib/utils/structured-data';

	let { data } = $props();

	// The closing panel's field raises "your project" while Book a call is hovered or focused
	let beacon = $state(false);
	const onBook = (e: Event) => (beacon = !!(e.target as Element | null)?.closest?.('[data-track="book"]'));

	const services: { area: Area; title: string; line: string }[] = [
		{ area: 'ai-cost', title: 'AI cost optimisation', line: 'Caching, model routing and leaner prompts for LLM bills that grow faster than users.' },
		{ area: 'agents', title: 'Agents and LLM pipelines', line: 'Evaluation harnesses first, then faster, cheaper, multilingual agents and RAG.' },
		{ area: 'computer-vision', title: 'Computer vision', line: 'Real-time detection on edge devices that keeps working when the network does not.' },
		{ area: 'full-stack', title: 'Full-stack product builds', line: 'Python and TypeScript products from first commit to production.' }
	];

	const road = roadPhotos[0];
	const person = generatePersonSchema({
		name: site.name,
		url: site.url,
		image: `${site.url}${portrait.src}`,
		jobTitle: 'AI engineer',
		email: site.email,
		socialLinks: Object.values(site.social).map((s) => s.url)
	});
</script>

<SEO
	title="Codefred: AI engineer who cuts LLM costs and ships production AI"
	description="Senior AI engineer, 8+ years. Cut a FinTech's OpenAI bill 92%, halved worst-case LLM agent conversations, real-time computer vision on 50+ cameras. Book a call."
	canonical={site.url}
/>

<svelte:head>
	{@html `<script type="application/ld+json">${person}<\/script>`}
</svelte:head>

<!-- 1. Hero -->
<section>
	<div class="wrap grid items-start gap-10 pt-12 sm:pt-20 md:grid-cols-[1fr_auto] md:gap-16">
		<div class="max-w-2xl">
			<h1 class="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
				I turn expensive AI problems into efficient systems.
			</h1>
			<p class="mt-6 max-w-xl text-lg text-ink-muted">
				AI engineer, 8+ years in production. I cut LLM costs, speed up agents and ship computer vision that holds up.
			</p>
			<div class="mt-8 flex flex-wrap gap-3">
				<a href="/book" class="btn-primary" data-track="book" data-track-from="hero">Book a call</a>
				<a href="/work" class="btn-quiet" data-track="work" data-track-from="hero">See case studies</a>
			</div>
		</div>
		<div class="order-first md:order-none" use:tilt={{ max: 10 }}>
			<img
				src={portrait.src}
				srcset={portrait.srcset}
				sizes="(min-width: 768px) 16rem, 8rem"
				width={portrait.width}
				height={portrait.height}
				alt={portrait.alt}
				fetchpriority="high"
				class="aspect-square w-28 rounded object-cover sm:w-36 md:w-64"
			/>
		</div>
	</div>
</section>

<!-- 3D band: spend before and after, flattened by an optimisation pass (desktop only) -->
<div class="relative -mt-2 hidden h-60 md:block lg:h-72">
	<CostField dolly />
</div>

<!-- 2. Proof strip -->
<section class="wrap mt-12 sm:mt-16 md:mt-0" aria-labelledby="proof">
	<h2 id="proof" class="sr-only">Results</h2>
	<div use:rise>
		<ul use:tilt={{ max: 3 }} class="grid gap-px overflow-hidden rounded border border-line bg-line md:grid-cols-[1.4fr_1fr] md:grid-rows-2">
			{#each data.proof as study, i}
				<li class="bg-canvas {i === 0 ? 'md:row-span-2' : ''}">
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
	</div>
	<p class="mt-4 text-sm"><a href="/work" class="link">All case studies</a></p>
</section>

<!-- 3. What I do -->
<section class="wrap mt-24 sm:mt-32" aria-labelledby="services">
	<h2 id="services" class="h-section">What I do</h2>
	<ul class="mt-8 divide-y divide-line border-y border-line">
		{#each services as s, i}
			<li use:rise={{ delay: i * 90 }}>
				<a
					href={data.usedAreas.includes(s.area) ? `/work?area=${s.area}` : '/work#builds'}
					class="group grid gap-1 py-5 sm:grid-cols-[16rem_1fr_auto] sm:items-baseline sm:gap-8"
				>
					<h3 class="font-medium group-hover:text-accent">{s.title}</h3>
					<p class="copy text-ink-muted">{s.line}</p>
					<span aria-hidden="true" class="hidden text-ink-subtle group-hover:text-accent sm:inline">→</span>
				</a>
			</li>
		{/each}
	</ul>
</section>

<!-- 4. About teaser -->
<section class="wrap mt-28 sm:mt-40" aria-labelledby="about-h">
	<div use:rise class="grid items-center gap-8 sm:grid-cols-[14rem_1fr] sm:gap-12">
		{#if road}
			<div use:tilt={{ max: 10 }}>
				<img
					src={road.src}
					srcset={road.srcset}
					sizes="(min-width: 640px) 14rem, 70vw"
					width={road.width}
					height={road.height}
					alt={road.alt}
					loading="lazy"
					decoding="async"
					class="aspect-[4/5] w-56 rounded object-cover sm:w-full"
				/>
			</div>
		{/if}
		<div class="max-w-prose">
			<h2 id="about-h" class="h-section">Mechanical engineer turned AI engineer</h2>
			<p class="copy mt-3 text-ink-muted">
				Eight years of remote work for teams in the US, Canada and Australia. These days I build AI systems and make
				videos about the work.
			</p>
			<p class="mt-4 flex flex-wrap gap-x-6 gap-y-2">
				<a href="/about" class="link">More about me</a>
				<a href={site.cv} class="link" download data-track="cv" data-track-from="home-about">CV (PDF)</a>
			</p>
		</div>
	</div>
</section>

<!-- 5. Testimonials -->
<section class="wrap mt-24 sm:mt-32" aria-labelledby="quotes">
	<h2 id="quotes" class="sr-only">What people say</h2>
	<div class="max-w-3xl space-y-12">
		{#each testimonials as t, i}
			<figure use:rise={{ delay: i * 120 }}>
				<blockquote class="{i === 0 ? 'text-xl md:text-2xl' : 'text-lg'} leading-relaxed text-ink">“{t.quote}”</blockquote>
				<figcaption class="mt-4 text-sm">
					<span class="font-medium">{t.name}</span><span class="text-ink-muted">, {t.role}</span>
					<a href={t.source.url} class="link ml-2" target="_blank" rel="noopener">{t.source.label}</a>
				</figcaption>
			</figure>
		{/each}
	</div>
</section>

<!-- 6. Closing call to action -->
<!-- Bookend: the settled field beside the panel; Book a call raises "your project" -->
<div
	use:rise
	class="wrap relative mt-28 sm:mt-40"
	onpointerover={onBook}
	onpointerout={() => (beacon = false)}
	onfocusin={onBook}
	onfocusout={() => (beacon = false)}
	role="presentation"
>
	<BookCall
		variant="panel"
		narrow
		from="home-closing"
		heading="Is an AI system costing you too much?"
		body="Tell me what you're building. In {site.booking.minutes} minutes you'll know whether I can help and roughly what it would take."
	/>
	<div class="pointer-events-none absolute inset-y-0 right-4 hidden w-[40%] sm:right-6 md:block lg:right-8">
		<CostField calm bg="--surface" {beacon} />
	</div>
</div>
