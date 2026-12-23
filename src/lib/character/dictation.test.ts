import { describe, expect, it, vi } from 'vitest';
import { createDictation, type SpeechRecognition } from './dictation';

// A stand-in for the browser's SpeechRecognition
class FakeRecognition {
	static last: FakeRecognition;
	lang = '';
	interimResults = false;
	continuous = true;
	onresult: ((e: unknown) => void) | null = null;
	onerror: ((e: { error: string }) => void) | null = null;
	onend: (() => void) | null = null;
	start = vi.fn();
	stop = vi.fn(() => this.onend?.());
	abort = vi.fn(() => this.onend?.());
	constructor() {
		FakeRecognition.last = this;
	}
	say(text: string, isFinal: boolean) {
		this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text }], { isFinal })] });
	}
}

const setup = () => {
	const h = { onInterim: vi.fn(), onFinal: vi.fn(), onError: vi.fn(), onEnd: vi.fn() };
	const d = createDictation(FakeRecognition as unknown as new () => SpeechRecognition, h);
	return { d, h };
};

describe('dictation', () => {
	it('is unsupported without a recognition engine', () => {
		expect(createDictation(undefined, { onInterim() {}, onFinal() {}, onError() {}, onEnd() {} }).supported).toBe(false);
	});

	it('starts English, single-utterance recognition with interim results', () => {
		const { d } = setup();
		d.start();
		const r = FakeRecognition.last;
		expect(r.start).toHaveBeenCalled();
		expect(r.lang).toBe('en-US');
		expect(r.interimResults).toBe(true);
		expect(r.continuous).toBe(false);
	});

	it('streams interim words, then hands over the final sentence once', () => {
		const { d, h } = setup();
		d.start();
		FakeRecognition.last.say('how did you', false);
		FakeRecognition.last.say('how did you cut that bill', true);
		FakeRecognition.last.onend?.();
		expect(h.onInterim).toHaveBeenCalledWith('how did you');
		expect(h.onFinal).toHaveBeenCalledTimes(1);
		expect(h.onFinal).toHaveBeenCalledWith('how did you cut that bill');
		expect(h.onEnd).toHaveBeenCalled();
	});

	it('explains a blocked microphone in plain words', () => {
		const { d, h } = setup();
		d.start();
		FakeRecognition.last.onerror?.({ error: 'not-allowed' });
		expect(h.onError).toHaveBeenCalledWith(expect.stringMatching(/microphone/i));
	});

	it('stays quiet when nothing was heard', () => {
		const { d, h } = setup();
		d.start();
		FakeRecognition.last.onerror?.({ error: 'no-speech' });
		FakeRecognition.last.onend?.();
		expect(h.onError).not.toHaveBeenCalled();
		expect(h.onFinal).not.toHaveBeenCalled();
	});
});
