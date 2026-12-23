// What the talking character knows: a plain-text brief built only from the site's own content.
// It sits in the cached part of the prompt, so it must be deterministic (same input, same bytes).
// Never include site.legalName: the site uses "Codefred" only.
import { caseStudies } from '$lib/content/case-studies';
import { audit, auditPriceInline } from '$lib/data/offer';
import { services } from '$lib/data/services';
import { testimonials } from '$lib/data/testimonials';
import { stack, timeline } from '$lib/data/timeline';
import { site } from '$lib/config/site';

// Mirrors the About page (src/routes/about/+page.svelte)
const ABOUT = `Codefred studied mechanical engineering and wrote a first Python script to automate data collection for a thesis. More than eight years of building software since, almost all of it remote, for teams in the US, Canada and Australia. Today an AI engineer at O.xyz, working on an enterprise AI IDE, alongside a few consulting projects at a time: AI systems that cost too much, agents that need to get faster or multilingual, and products that need to ship. Also makes videos about the work on YouTube (${site.social.youtube.handle}) and Instagram (${site.social.instagram.handle}).`;

export function buildKnowledge(): string {
	const lines: string[] = [];
	lines.push('## About', ABOUT, '');

	lines.push('## Experience');
	for (const m of timeline) lines.push(`- ${m.years}: ${m.role}, ${m.org}. ${m.highlight}`);
	lines.push(`Stack: ${stack.map((g) => `${g.group}: ${g.items.join(', ')}`).join('; ')}.`, '');

	lines.push('## Services');
	for (const s of services) lines.push(`- ${s.title}: ${s.line}`);
	lines.push('');

	lines.push('## Case studies');
	for (const { meta } of caseStudies) {
		lines.push(
			`### ${meta.title}`,
			`Client: ${meta.client}. Role: ${meta.role}. Timeline: ${meta.timeline}.`,
			`Result: ${meta.result.label}, ${meta.result.before} -> ${meta.result.after}.`,
			`Problem: ${meta.problem}`,
			`Approach: ${meta.approach}`,
			`Outcome: ${meta.outcome}`,
			`Page: ${site.url}/work/${meta.slug}`,
			''
		);
	}

	lines.push(
		'## AI cost audit',
		`${audit.name}: ${audit.summary} ${audit.duration}, ${auditPriceInline()}. ${audit.priceNote}`,
		`It's for teams where: ${audit.forWho.join(' ')}`,
		`Includes: ${audit.includes.map((i) => `${i.title} (${i.line})`).join(' ')}`,
		`How it works: ${audit.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.line}`).join(' ')}`,
		`Page: ${site.url}${audit.href}`,
		''
	);

	lines.push('## Testimonials');
	for (const t of testimonials) lines.push(`- "${t.quote}" (${t.name}, ${t.role}; ${t.source.label}: ${t.source.url})`);
	lines.push('');

	lines.push(
		'## Links',
		`Book a call (${site.booking.minutes} minutes, free): ${site.booking.url}`,
		`Case studies: ${site.url}/work`,
		`YouTube: ${site.social.youtube.url}`,
		`LinkedIn: ${site.social.linkedin.url}`,
		`GitHub: ${site.social.github.url}`
	);
	return lines.join('\n');
}
