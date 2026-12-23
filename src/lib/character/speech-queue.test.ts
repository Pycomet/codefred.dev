import { describe, expect, it, vi } from 'vitest';
import { createSpeechQueue } from './speech-queue';

const deferred = <T>() => {
	let resolve!: (v: T) => void;
	let reject!: (e: unknown) => void;
	const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
	return { promise, resolve, reject };
};
const buf = (n: number) => new Uint8Array([n]).buffer;
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('speech queue', () => {
	it('plays strictly in order even when later audio arrives first', async () => {
		const fetches = new Map<string, ReturnType<typeof deferred<ArrayBuffer>>>();
		const played: number[] = [];
		const q = createSpeechQueue({
			fetchAudio: (t) => {
				const d = deferred<ArrayBuffer>();
				fetches.set(t, d);
				return d.promise;
			},
			play: async (b) => void played.push(new Uint8Array(b)[0])
		});
		q.add('one');
		q.add('two');
		await tick();
		fetches.get('two')!.resolve(buf(2));
		await tick();
		expect(played).toEqual([]);
		fetches.get('one')!.resolve(buf(1));
		q.end();
		await q.done;
		expect(played).toEqual([1, 2]);
	});

	it('skips a sentence whose audio fails and reports it once', async () => {
		const played: number[] = [];
		const onError = vi.fn();
		const q = createSpeechQueue({
			fetchAudio: async (t) => {
				if (t === 'bad') throw new Error('502');
				return buf(t === 'a' ? 1 : 3);
			},
			play: async (b) => void played.push(new Uint8Array(b)[0])
		});
		q.onError(onError);
		q.add('a');
		q.add('bad');
		q.add('c');
		q.end();
		await q.done;
		expect(played).toEqual([1, 3]);
		expect(onError).toHaveBeenCalledTimes(1);
	});

	it('stop() aborts pending fetches and resolves done', async () => {
		const signals: AbortSignal[] = [];
		const q = createSpeechQueue({
			fetchAudio: (_t, signal) => {
				signals.push(signal);
				return new Promise(() => {});
			},
			play: async () => {}
		});
		q.add('one');
		await tick();
		q.stop();
		await q.done;
		expect(signals.every((s) => s.aborted)).toBe(true);
	});
});

describe('speech queue stop during playback', () => {
	it('stop() resolves done even when the current play never finishes', async () => {
		const q = createSpeechQueue({ fetchAudio: async () => buf(1), play: () => new Promise(() => {}) });
		q.add('one');
		await tick();
		await tick();
		q.stop();
		const settled = await Promise.race([q.done.then(() => true), new Promise((r) => setTimeout(() => r(false), 200))]);
		expect(settled).toBe(true);
	});
});

describe('speech queue reports each sentence in order', () => {
	it('passes the sentence text to play, and reports failed ones at their turn via onSkip', async () => {
		const events: string[] = [];
		const q = createSpeechQueue({
			fetchAudio: async (t) => {
				if (t === 'two') throw new Error('402');
				return buf(1);
			},
			play: async (_b, text) => void events.push(`play ${text}`)
		});
		q.onSkip((text) => events.push(`skip ${text}`));
		q.add('one');
		q.add('two');
		q.add('three');
		q.end();
		await q.done;
		expect(events).toEqual(['play one', 'skip two', 'play three']);
	});
});
