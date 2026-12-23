// Captions that keep pace with the voice: given how far through a sentence the audio is
// (0 to 1), the words spoken so far. Weighted by length, since long words take longer to say.

export function revealWords(sentence: string, fraction: number): string {
	if (fraction <= 0) return '';
	if (fraction >= 1) return sentence;
	const words = sentence.split(' ');
	const budget = fraction * sentence.length;
	let used = 0;
	let count = 0;
	for (const w of words) {
		// A word appears once speaking has reached its middle
		if (used + w.length / 2 > budget) break;
		used += w.length + 1;
		count++;
	}
	return words.slice(0, count).join(' ');
}
