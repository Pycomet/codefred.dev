import type { Area } from '$lib/content/case-studies';

// What Codefred offers. Shared by Home and the talking character's knowledge brief.
export const services: { area: Area; title: string; line: string }[] = [
	{ area: 'ai-cost', title: 'AI cost optimisation', line: 'Caching, model routing and leaner prompts for LLM bills that grow faster than users.' },
	{ area: 'agents', title: 'Agents and LLM pipelines', line: 'Evaluation harnesses first, then faster, cheaper, multilingual agents and RAG.' },
	{ area: 'computer-vision', title: 'Computer vision', line: 'Real-time detection on edge devices that keeps working when the network does not.' },
	{ area: 'full-stack', title: 'Full-stack product builds', line: 'Python and TypeScript products from first commit to production.' }
];
