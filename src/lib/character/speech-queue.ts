// Speaks sentences in order: fetches audio one sentence ahead, plays strictly in sequence,
// skips a sentence whose audio fails (reporting it at its turn via onSkip, so its caption
// can show), and stops on demand.

interface Deps {
	fetchAudio(text: string, signal: AbortSignal): Promise<ArrayBuffer>;
	play(buffer: ArrayBuffer, text: string): Promise<void>;
}

export function createSpeechQueue({ fetchAudio, play }: Deps) {
	const controller = new AbortController();
	const pending: { text: string; audio: Promise<ArrayBuffer | null> }[] = [];
	let ended = false;
	let errorHandler: (e: unknown) => void = () => {};
	let skipHandler: (text: string) => void = () => {};
	let wake: (() => void) | undefined;

	const fetchOne = (text: string) =>
		fetchAudio(text, controller.signal).catch((e) => {
			if (!controller.signal.aborted) errorHandler(e);
			return null;
		});

	// Resolves when stop() is called, so a fetch that never settles can't hold the queue open
	const stopped = new Promise<null>((r) => controller.signal.addEventListener('abort', () => r(null)));

	const done = (async () => {
		while (!controller.signal.aborted) {
			const next = pending.shift();
			if (!next) {
				if (ended) return;
				await new Promise<void>((r) => (wake = r));
				continue;
			}
			const audio = await Promise.race([next.audio, stopped]);
			if (controller.signal.aborted) return;
			if (!audio) {
				skipHandler(next.text);
				continue;
			}
			// Raced with stop(), so a sentence that never finishes playing can't hold the queue open
			await Promise.race([play(audio, next.text).catch(errorHandler), stopped]);
		}
	})();

	const nudge = () => {
		wake?.();
		wake = undefined;
	};

	return {
		add(sentence: string) {
			if (ended || controller.signal.aborted) return;
			pending.push({ text: sentence, audio: fetchOne(sentence) });
			nudge();
		},
		/** No more sentences are coming; `done` resolves after the last one plays */
		end() {
			ended = true;
			nudge();
		},
		stop() {
			controller.abort();
			pending.length = 0;
			nudge();
		},
		done,
		onError(cb: (e: unknown) => void) {
			errorHandler = cb;
		},
		/** A sentence whose audio failed, reported in order, when its turn comes */
		onSkip(cb: (text: string) => void) {
			skipHandler = cb;
		}
	};
}
