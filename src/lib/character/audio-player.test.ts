import { describe, expect, it, vi } from 'vitest';
import { createPlayer } from './audio-player';

// A stand-in AudioContext: decodes to a fake buffer, and sources "play" until ended or stopped
function fakeContext(state: AudioContextState = 'running') {
	const sources: { stop: () => void; onended: (() => void) | null; started: boolean }[] = [];
	const ctx = {
		state,
		resume: vi.fn(async () => {}),
		decodeAudioData: vi.fn(async () => ({ duration: 0.05 })),
		createBufferSource: () => {
			const s = {
				buffer: null as unknown,
				onended: null as (() => void) | null,
				started: false,
				connect: vi.fn(),
				start() {
					s.started = true;
				},
				stop: vi.fn(() => s.onended?.())
			};
			sources.push(s);
			return s;
		}
	};
	return { ctx: ctx as unknown as AudioContext, sources };
}
const out = {} as AudioNode;

describe('audio player', () => {
	it('stop() cuts the sentence that is playing and settles its play()', async () => {
		const { ctx, sources } = fakeContext();
		const player = createPlayer(ctx, out);
		const playing = player.play(new ArrayBuffer(8));
		await vi.waitFor(() => expect(sources[0]?.started).toBe(true));
		player.stop();
		await expect(playing).resolves.toBeUndefined();
		expect(sources[0].stop).toHaveBeenCalled();
	});

	it('resolves without playing when the audio context will not run', async () => {
		const { ctx, sources } = fakeContext('suspended');
		await expect(createPlayer(ctx, out).play(new ArrayBuffer(8))).resolves.toBeUndefined();
		expect(sources).toHaveLength(0);
	});

	it('gives up on a sentence that never reports ending', async () => {
		vi.useFakeTimers();
		const { ctx, sources } = fakeContext();
		const playing = createPlayer(ctx, out).play(new ArrayBuffer(8));
		await vi.waitFor(() => expect(sources[0]?.started).toBe(true));
		vi.advanceTimersByTime(1100);
		await expect(playing).resolves.toBeUndefined();
		vi.useRealTimers();
	});

	it('reports when a sentence starts and how long it lasts', async () => {
		const { ctx, sources } = fakeContext();
		const starts: number[] = [];
		const playing = createPlayer(ctx, out).play(new ArrayBuffer(8), (d) => starts.push(d));
		await vi.waitFor(() => expect(sources[0]?.started).toBe(true));
		expect(starts).toEqual([0.05]);
		(sources[0].stop as unknown as () => void)();
		await playing;
	});
});
