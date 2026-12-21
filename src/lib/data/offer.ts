// The AI cost audit: the fixed-scope first engagement. Single source for /audit, Home and /book.
// Scope follows the method in src/content/case-studies/cost-reduction.md.

export const audit = {
	name: 'AI cost audit',
	href: '/audit',
	duration: '2 weeks',
	// The starting fee shown to visitors; each audit is quoted after the intro call.
	// Set to null to show "Fixed fee, agreed before we start" instead.
	price: '$2,500' as string | null,
	priceNote: 'Fixed fee, quoted after the intro call, based on the size of your system.',
	summary:
		'A fixed-fee, two-week review of your LLM spend, ending in a ranked plan of what to change and what each change saves.',
	forWho: [
		'Your LLM bill is growing faster than your users.',
		'Most requests go to one large model, whatever the task.',
		'You want lower costs without a rewrite or worse answers.'
	],
	includes: [
		{ title: 'Where the money goes', line: 'Spend broken down by feature, model and request type, from your logs and billing.' },
		{ title: 'Caching', line: 'How much of your traffic repeats, and what a semantic cache would save.' },
		{ title: 'Model routing', line: 'Which requests can move to cheaper models, checked against samples of your real traffic.' },
		{ title: 'Token waste', line: 'Where prompts and responses can be shorter, such as structured outputs instead of prose.' },
		{ title: 'A ranked plan', line: 'Each change with its estimated monthly saving, effort and risk, in the order to do them.' },
		{ title: 'Walkthrough call', line: 'An hour with your team going through the findings and answering questions.' }
	],
	steps: [
		{ title: 'Intro call', line: 'Free, 30 minutes. We check your setup and whether the audit is worth it for you.' },
		{ title: 'Read-only access', line: 'Logs, billing exports and the prompt code. Nothing in your system changes.' },
		{ title: 'Report and walkthrough', line: 'Two weeks later. If you want help making the changes, I quote that separately.' }
	]
} as const;

/** "From $2,500", or "Fixed fee, agreed before we start" with no price set */
export const auditPrice = () => (audit.price ? `From ${audit.price}` : 'Fixed fee, agreed before we start');

/** The same, for use mid-sentence ("2 weeks, from $2,500.") */
export const auditPriceInline = () => auditPrice().charAt(0).toLowerCase() + auditPrice().slice(1);
