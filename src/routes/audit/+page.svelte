<script lang="ts">
	import SEO from '$components/SEO.svelte';
	import Result from '$components/work/Result.svelte';
	import BookCall from '$components/BookCall.svelte';
	import { audit, auditPrice } from '$lib/data/offer';
	import { getCaseStudy } from '$lib/content/case-studies';

	const proof = getCaseStudy('cost-reduction')!.meta;
</script>

<SEO
	title="AI cost audit: find out what your LLM bill should be | Codefred"
	description="A fixed-fee, two-week review of your LLM spend: caching, model routing and token waste, ending in a ranked plan with the monthly saving of each change."
	canonical="https://codefred.dev/audit"
/>

<div class="wrap pt-14 sm:pt-20">
	<p class="font-mono text-xs uppercase tracking-[0.2em] text-accent">Start here</p>
	<h1 class="mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
		{audit.name}: find out what your LLM bill should be.
	</h1>
	<p class="mt-6 max-w-2xl text-lg text-ink-muted">{audit.summary}</p>

	<dl class="mt-8 flex flex-wrap gap-x-10 gap-y-4 text-sm">
		<div>
			<dt class="text-ink-subtle">Length</dt>
			<dd class="mt-1 font-medium">{audit.duration}</dd>
		</div>
		<div>
			<dt class="text-ink-subtle">Price</dt>
			<dd class="mt-1 font-medium">{auditPrice()}</dd>
		</div>
		<div>
			<dt class="text-ink-subtle">Access</dt>
			<dd class="mt-1 font-medium">Read-only</dd>
		</div>
	</dl>
	{#if audit.price}
		<p class="mt-3 text-sm text-ink-muted">{audit.priceNote}</p>
	{/if}
	<div class="mt-8 flex flex-wrap gap-3">
		<a href="/book" class="btn-primary" data-track="book" data-track-from="audit-hero">Book a call</a>
		<a href="/work/{proof.slug}" class="btn-quiet">Read the case study</a>
	</div>

	<section class="mt-24" aria-labelledby="for-h">
		<h2 id="for-h" class="h-section">It's for you if</h2>
		<ul class="mt-6 max-w-2xl space-y-3">
			{#each audit.forWho as line}
				<li class="flex gap-3 text-lg">
					<span aria-hidden="true" class="text-accent">→</span><span>{line}</span>
				</li>
			{/each}
		</ul>
	</section>

	<section class="mt-24" aria-labelledby="includes-h">
		<h2 id="includes-h" class="h-section">What you get</h2>
		<ol class="mt-8 grid gap-px overflow-hidden rounded border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
			{#each audit.includes as item, i}
				<li class="bg-canvas p-6">
					<span class="font-mono text-sm text-accent">0{i + 1}</span>
					<h3 class="mt-2 font-medium">{item.title}</h3>
					<p class="mt-2 text-ink-muted">{item.line}</p>
				</li>
			{/each}
		</ol>
	</section>

	<section class="mt-24" aria-labelledby="how-h">
		<h2 id="how-h" class="h-section">How it works</h2>
		<ol class="mt-8 max-w-2xl space-y-8">
			{#each audit.steps as step, i}
				<li class="grid grid-cols-[2.5rem_1fr] gap-x-3">
					<span class="pt-0.5 font-mono text-sm text-accent">0{i + 1}</span>
					<span>
						<span class="block font-medium">{step.title}</span>
						<span class="mt-1 block text-ink-muted">{step.line}</span>
					</span>
				</li>
			{/each}
		</ol>
	</section>

	<section class="mt-24" aria-labelledby="proof-h">
		<h2 id="proof-h" class="h-section">The same method, at a Series B FinTech</h2>
		<div class="mt-8 max-w-2xl rounded border border-line p-6 md:p-8">
			<Result result={proof.result} size="lg" stacked accent />
			<p class="copy mt-6 text-ink-muted">{proof.approach} {proof.outcome}</p>
			<p class="mt-4 text-sm"><a href="/work/{proof.slug}" class="link">Read the case study</a></p>
		</div>
	</section>

	<div class="mt-24">
		<BookCall
			variant="panel"
			from="audit"
			heading="Is the audit worth it for you?"
			body="Book a free 30-minute call. Bring a rough idea of your monthly LLM spend and I'll tell you whether an audit would pay for itself."
		/>
	</div>
</div>
