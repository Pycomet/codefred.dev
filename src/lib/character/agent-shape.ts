// The maths behind the floating AI agent: where its cubes sit, how the voice ripples them,
// how it blends between moods, and where its eyes look. Kept pure so it can be tested;
// agent.ts mirrors `ripple` in its shader.

export type Mood = 'idle' | 'listening' | 'thinking' | 'talking';
export type MoodWeights = Record<Mood, number>;

const MOODS: Mood[] = ['idle', 'listening', 'thinking', 'talking'];
export const MAX_RIPPLE = 0.35;
const MAX_EYE = 0.12;

/** `n` points spread evenly over the unit sphere (Fibonacci lattice) */
export function shellPoints(n: number): [number, number, number][] {
	const golden = Math.PI * (3 - Math.sqrt(5));
	return Array.from({ length: n }, (_, i) => {
		const y = 1 - (2 * (i + 0.5)) / n;
		const r = Math.sqrt(1 - y * y);
		const a = i * golden;
		return [Math.cos(a) * r, y, Math.sin(a) * r];
	});
}

/** How far a cube at height `y` (-1 to 1) moves outward at voice `level` (0 to 1) and time `t` */
export function ripple(level: number, y: number, t: number): number {
	const l = Math.min(Math.max(level, 0), 1);
	const wave = 0.5 + 0.5 * Math.sin(y * 6 - t * 9);
	return l * MAX_RIPPLE * (0.6 + 0.4 * wave);
}

/** Step the mood weights a fraction `k` of the way toward `target` */
export function blendMood(w: MoodWeights, target: Mood, k: number): MoodWeights {
	return Object.fromEntries(MOODS.map((m) => [m, w[m] + ((m === target ? 1 : 0) - w[m]) * k])) as MoodWeights;
}

/** Eye offset toward the pointer, given in normalised screen coordinates (-1 to 1) */
export function eyeOffset(px: number, py: number): [number, number] {
	const c = (v: number) => Math.min(Math.max(v, -1), 1) * MAX_EYE;
	return [c(px) + 0, c(py) + 0];
}

/**
 * Given recent frame times (ms), true once at least a second has been measured and the device
 * averages under 20 fps. The agent then stops animating and redraws only when its mood changes.
 */
export function tooSlow(frameMs: number[]): boolean {
	const total = frameMs.reduce((a, b) => a + b, 0);
	if (total < 1000) return false;
	return frameMs.length / (total / 1000) < 20;
}
