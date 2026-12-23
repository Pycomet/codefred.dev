// Plays one decoded sentence at a time through `output`, and can cut it off. Every play()
// settles: when the sentence ends, when stop() is called, when the audio context won't run
// (iOS after a call, a refused resume), or after the sentence's length plus a second.

export function createPlayer(ctx: AudioContext, output: AudioNode) {
	let current: { source: AudioBufferSourceNode; done: () => void } | undefined;

	return {
		/** Plays one sentence; `onStart` gets its length in seconds just as it starts */
		async play(buffer: ArrayBuffer, onStart?: (duration: number) => void): Promise<void> {
			if (ctx.state !== 'running') await ctx.resume().catch(() => {});
			if (ctx.state !== 'running') return;
			const decoded = await ctx.decodeAudioData(buffer.slice(0));
			await new Promise<void>((resolve) => {
				const source = ctx.createBufferSource();
				source.buffer = decoded;
				source.connect(output);
				const timer = setTimeout(() => done(), (decoded.duration + 1) * 1000);
				const done = () => {
					clearTimeout(timer);
					if (current?.source === source) current = undefined;
					resolve();
				};
				source.onended = done;
				current = { source, done };
				onStart?.(decoded.duration);
				source.start();
			});
		},
		stop() {
			const c = current;
			current = undefined;
			if (!c) return;
			try {
				c.source.stop();
			} catch {
				// already stopped
			}
			c.done();
		}
	};
}
