import { featuredCaseStudies, caseStudies } from '$lib/content/case-studies';

export const load = () => ({
	proof: featuredCaseStudies,
	// Only areas with case studies get a filtered /work link
	usedAreas: [...new Set(caseStudies.map((c) => c.meta.area))]
});
