import { featuredCaseStudies, caseStudies } from '$lib/content/case-studies';

export const load = () => ({
	proof: featuredCaseStudies,
	// The case study the Home story is told through (its problem, numbers and timeline)
	story: caseStudies.find((c) => c.meta.slug === 'cost-reduction')!.meta,
	// Only areas with case studies get a filtered /work link
	usedAreas: [...new Set(caseStudies.map((c) => c.meta.area))]
});
