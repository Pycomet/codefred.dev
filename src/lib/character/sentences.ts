// Splits a streamed reply into sentences, so each can be spoken as soon as it's complete.
// A sentence ends at . ! or ? followed by whitespace and a new sentence's first character;
// decimals ($4.8k, 0.8s), URLs (codefred.dev) and common abbreviations stay whole.

const ABBREVIATIONS = new Set(['e.g', 'i.e', 'etc', 'vs', 'mr', 'mrs', 'dr', 'approx']);
const BOUNDARY = /[.!?]["')\]]*\s+(?=["'(A-Z0-9$])/g;

export function createSentenceSplitter() {
	let buffer = '';

	const take = (): string[] => {
		const out: string[] = [];
		let start = 0;
		BOUNDARY.lastIndex = 0;
		for (let m = BOUNDARY.exec(buffer); m; m = BOUNDARY.exec(buffer)) {
			const end = m.index + m[0].trimEnd().length;
			const lastWord = buffer.slice(start, m.index).split(/\s+/).pop()?.toLowerCase() ?? '';
			if (buffer[m.index] === '.' && ABBREVIATIONS.has(lastWord)) continue;
			const sentence = buffer.slice(start, end).trim();
			if (sentence) out.push(sentence);
			start = m.index + m[0].length;
		}
		buffer = buffer.slice(start);
		return out;
	};

	return {
		push(chunk: string): string[] {
			buffer += chunk;
			return take();
		},
		flush(): string[] {
			const rest = buffer.trim();
			buffer = '';
			return rest ? [rest] : [];
		}
	};
}
