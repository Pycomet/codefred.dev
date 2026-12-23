// Mouth movement from the voice: audio loudness (RMS) -> the VRM "aa" mouth shape (0-1).
const NOISE_FLOOR = 0.02;
const GAIN = 4;
const SMOOTHING = 0.5;

export function levelToMouth(rms: number, prev: number): number {
	const target = rms <= NOISE_FLOOR ? 0 : Math.min(1, (rms - NOISE_FLOOR) * GAIN);
	const next = prev + (target - prev) * SMOOTHING;
	return Math.min(1, Math.max(0, next < 0.001 ? 0 : next));
}

/** RMS of the analyser's current waveform, 0-1 */
export function readLevel(analyser: AnalyserNode, buffer: Float32Array<ArrayBuffer>): number {
	analyser.getFloatTimeDomainData(buffer);
	let sum = 0;
	for (const v of buffer) sum += v * v;
	return Math.sqrt(sum / buffer.length);
}
