// Talking to the agent: wraps the browser's speech recognition (Chrome, Edge, Safari; none
// in Firefox). Words stream into the text box as they're heard; the final sentence is sent.
// Chrome sends the audio to Google for transcription; the mic button's tooltip says so.

interface Handlers {
	onInterim(text: string): void;
	onFinal(text: string): void;
	onError(message: string): void;
	onEnd(): void;
}

// The slice of the Web Speech API used here (TypeScript's DOM types don't include it)
export interface SpeechRecognition {
	lang: string;
	interimResults: boolean;
	continuous: boolean;
	onresult: ((e: SpeechRecognitionEvent) => void) | null;
	onerror: ((e: { error: string }) => void) | null;
	onend: (() => void) | null;
	start(): void;
	stop(): void;
	abort(): void;
}
interface SpeechRecognitionEvent {
	resultIndex: number;
	results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

type Recognition = new () => SpeechRecognition;

const MESSAGES: Record<string, string> = {
	'not-allowed': 'Your browser blocked the microphone. Allow it in the address bar, or type instead.',
	'service-not-allowed': 'Your browser blocked the microphone. Allow it in the address bar, or type instead.',
	'audio-capture': "I can't find a microphone. You can type instead.",
	network: "Speech recognition needs a connection. You can type instead."
};

export function createDictation(Engine: Recognition | undefined, h: Handlers) {
	let rec: SpeechRecognition | undefined;
	let final = '';

	return {
		supported: Boolean(Engine),
		start() {
			if (!Engine) return;
			final = '';
			rec = new Engine();
			rec.lang = 'en-US';
			rec.interimResults = true;
			rec.continuous = false;
			rec.onresult = (e: SpeechRecognitionEvent) => {
				let text = '';
				let isFinal = false;
				for (let i = e.resultIndex; i < e.results.length; i++) {
					text += e.results[i][0].transcript;
					isFinal ||= e.results[i].isFinal;
				}
				if (isFinal) final = text.trim();
				else h.onInterim(text.trim());
			};
			rec.onerror = (e) => {
				// Silence and a deliberate stop aren't errors worth showing
				if (e.error === 'no-speech' || e.error === 'aborted') return;
				h.onError(MESSAGES[e.error] ?? "I couldn't hear that. You can type instead.");
			};
			rec.onend = () => {
				rec = undefined;
				if (final) h.onFinal(final);
				final = '';
				h.onEnd();
			};
			rec.start();
		},
		/** Stop listening and send what was heard so far */
		stop() {
			rec?.stop();
		},
		/** Stop listening and throw it away */
		cancel() {
			final = '';
			rec?.abort();
		}
	};
}

/** The browser's recognition engine, if it has one */
export const browserRecognition = (): Recognition | undefined =>
	typeof window === 'undefined'
		? undefined
		: ((window as unknown as { SpeechRecognition?: Recognition; webkitSpeechRecognition?: Recognition }).SpeechRecognition ??
			(window as unknown as { webkitSpeechRecognition?: Recognition }).webkitSpeechRecognition);
