// The floating AI agent: an orb of small cubes (the Home story's building block) with two
// glowing eyes. Idle it breathes and turns; listening it leans toward the cursor; thinking its
// cubes swirl; talking its shell ripples outward with the voice. Transparent canvas, one draw
// call for the shell. Loaded on demand; three.js is shared with the Home story scene.
import {
	BoxGeometry,
	CapsuleGeometry,
	Color,
	Group,
	IcosahedronGeometry,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LinearSRGBColorSpace,
	Mesh,
	PerspectiveCamera,
	Scene,
	ShaderMaterial,
	WebGLRenderer
} from 'three';
import { blendMood, eyeOffset, MAX_RIPPLE, shellPoints, tooSlow, type Mood, type MoodWeights } from './agent-shape';

export type { Mood };

export interface Agent {
	setMood(m: Mood): void;
	/** Voice level, 0 to 1 */
	setLevel(level: number): void;
	/** Pointer in normalised coordinates relative to the agent, -1 to 1 */
	setPointer(x: number, y: number): void;
	destroy(): void;
}

const CUBES = 260;

const SHELL_VERT = /* glsl */ `
	attribute vec3 aDir;
	attribute float aSeed;
	uniform float uTime;
	uniform float uLevel;
	uniform float uListen;
	uniform float uThink;
	uniform vec2 uPointer;
	varying float vShade;
	varying float vGlow;

	vec3 rotY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }

	void main() {
		vec3 dir = aDir;
		// Thinking: bands of cubes swirl at different speeds
		dir = rotY(dir, uThink * sin(uTime * 1.3 + aDir.y * 3.0) * 0.7);
		// Listening: the front leans toward the cursor
		dir = normalize(dir + vec3(uPointer, 0.0) * 0.18 * uListen * max(dir.z, 0.0));

		float wave = 0.5 + 0.5 * sin(dir.y * 6.0 - uTime * 9.0);
		float push = clamp(uLevel, 0.0, 1.0) * ${MAX_RIPPLE.toFixed(2)} * (0.6 + 0.4 * wave);
		float r = 1.0 + 0.02 * sin(uTime * 1.6 + aSeed * 6.28) + push;
		float size = 0.17 * (0.85 + 0.3 * aSeed) * (1.0 + uLevel * 0.25);

		// Each cube faces outward
		vec3 z = dir;
		vec3 x = normalize(cross(abs(z.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), z));
		vec3 y = cross(z, x);
		// Flat tiles lying on the surface (thin outward), so it reads as a faceted sphere
		vec3 pos = dir * r + mat3(x, y, z) * (position * vec3(size, size, size * 0.3));

		vec3 n = normalize(normalMatrix * (mat3(x, y, z) * normal));
		vShade = 0.55 + 0.45 * max(n.z, 0.0);
		// A few tiles twinkle, like an active mind; the voice lights the rippling bands
		float twinkle = step(0.985, fract(sin(aSeed * 91.7 + floor(uTime * 2.0)) * 43758.5));
		vGlow = max(push / ${MAX_RIPPLE.toFixed(2)}, twinkle * 0.8);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
	}
`;
const SHELL_FRAG = /* glsl */ `
	uniform vec3 uAccent;
	varying float vShade;
	varying float vGlow;
	void main() {
		vec3 c = mix(uAccent * vShade, vec3(1.0), vGlow * 0.55);
		gl_FragColor = vec4(c, 1.0);
	}
`;
const FLAT_VERT = /* glsl */ `
	varying float vShade;
	void main() {
		vShade = 0.6 + 0.4 * max(normalize(normalMatrix * normal).z, 0.0);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	}
`;
const FLAT_FRAG = /* glsl */ `
	uniform vec3 uColor;
	uniform float uAlpha;
	varying float vShade;
	void main() { gl_FragColor = vec4(uColor * vShade, uAlpha); }
`;

export function createAgent(canvas: HTMLCanvasElement, opts: { still: boolean }): Agent {
	let { still } = opts;
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true }); // throws without WebGL
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	renderer.setClearColor(0x000000, 0);

	const scene = new Scene();
	const camera = new PerspectiveCamera(30, 1, 0.1, 20);
	camera.position.set(0, 0, 5.4);

	const accent = new Color();
	const eyeColor = new Color();
	const coreColor = new Color();

	// Shell: one instanced draw call
	const box = new BoxGeometry(1, 1, 1);
	const shellGeometry = new InstancedBufferGeometry().copy(box as unknown as InstancedBufferGeometry);
	shellGeometry.instanceCount = CUBES;
	const dirs = new Float32Array(CUBES * 3);
	const seeds = new Float32Array(CUBES);
	shellPoints(CUBES).forEach((p, i) => {
		dirs.set(p, i * 3);
		seeds[i] = ((i * 7919) % 1000) / 1000;
	});
	shellGeometry.setAttribute('aDir', new InstancedBufferAttribute(dirs, 3));
	shellGeometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 1));
	const shellMaterial = new ShaderMaterial({
		vertexShader: SHELL_VERT,
		fragmentShader: SHELL_FRAG,
		uniforms: {
			uTime: { value: 0 },
			uLevel: { value: 0 },
			uListen: { value: 0 },
			uThink: { value: 0 },
			uPointer: { value: [0, 0] },
			uAccent: { value: accent }
		}
	});
	const shell = new Mesh(shellGeometry, shellMaterial);
	shell.frustumCulled = false;

	// A faint core so the gaps between cubes don't look empty
	const coreGeometry = new IcosahedronGeometry(0.9, 3);
	const coreMaterial = new ShaderMaterial({
		vertexShader: FLAT_VERT,
		fragmentShader: FLAT_FRAG,
		transparent: true,
		uniforms: { uColor: { value: coreColor }, uAlpha: { value: 0.85 } }
	});
	const core = new Mesh(coreGeometry, coreMaterial);

	// Eyes: two capsules on a face that doesn't spin with the shell
	const eyeGeometry = new CapsuleGeometry(0.095, 0.17, 8, 16);
	const eyeMaterial = new ShaderMaterial({
		vertexShader: FLAT_VERT,
		fragmentShader: FLAT_FRAG,
		uniforms: { uColor: { value: eyeColor }, uAlpha: { value: 1 } }
	});
	const face = new Group();
	const eyes = [-0.21, 0.21].map((x) => {
		const eye = new Mesh(eyeGeometry, eyeMaterial);
		eye.position.set(x * 1.1, 0.06, 1.12);
		face.add(eye);
		return eye;
	});

	const body = new Group();
	body.add(core, shell);
	scene.add(body, face);

	const tokenColor = (name: string, target: Color) => {
		const [r, g, b] = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
		target.setRGB(r / 255, g / 255, b / 255, LinearSRGBColorSpace);
	};
	const applyTheme = () => {
		tokenColor('--accent', accent);
		eyeColor.copy(accent).lerp(new Color(1, 1, 1), 0.85);
		// A bright core that glows through the gaps between tiles
		coreColor.copy(accent).lerp(new Color(1, 1, 1), 0.55);
		if (still) draw();
	};
	const themeObserver = new MutationObserver(applyTheme);
	themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	const scheme = matchMedia('(prefers-color-scheme: dark)');
	scheme.addEventListener('change', applyTheme);

	const resize = () => {
		const { clientWidth: w, clientHeight: h } = canvas;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.updateProjectionMatrix();
		if (still) draw();
	};
	const sizeObserver = new ResizeObserver(resize);
	sizeObserver.observe(canvas);

	let weights: MoodWeights = { idle: 1, listening: 0, thinking: 0, talking: 0 };
	let mood: Mood = 'idle';
	let level = 0;
	let pointer: [number, number] = [0, 0];
	let look: [number, number] = [0, 0];
	let time = 0;
	let spin = 0;
	let nextBlink = 2.5;
	let raf = 0;
	let last = 0;

	function draw() {
		renderer.render(scene, camera);
	}

	// Weak devices: measure the first frames, then fall back to a still agent
	const frameTimes: number[] = [];
	let lastRaw = 0;

	function frame(now: number) {
		raf = requestAnimationFrame(frame);
		if (lastRaw && frameTimes.length < 120) {
			frameTimes.push(now - lastRaw);
			if (tooSlow(frameTimes)) {
				cancelAnimationFrame(raf);
				raf = 0;
				still = true;
				canvas.dataset.still = 'true'; // the dock stops its CSS bob too
				level = 0;
				weights = blendMood(weights, mood, 1);
				draw();
				return;
			}
		}
		lastRaw = now;
		const dt = Math.min((now - (last || now)) / 1000, 0.05);
		// Idle at ~30fps, full rate while something is happening
		if (mood === 'idle' && now - last < 30) return;
		last = now;
		time += dt;
		weights = blendMood(weights, mood, Math.min(dt * 4, 1));

		const u = shellMaterial.uniforms;
		u.uTime.value = time;
		u.uLevel.value = level * weights.talking;
		u.uListen.value = weights.listening;
		u.uThink.value = weights.thinking;
		u.uPointer.value = pointer;

		spin += dt * (0.18 + weights.thinking * 1.1);
		body.rotation.y = spin;
		body.rotation.x = Math.sin(time * 0.4) * 0.08;

		// Eyes: follow the pointer (up and to the side while thinking), blink every few seconds
		const target = weights.thinking > 0.5 ? eyeOffset(0.6, 0.8) : eyeOffset(pointer[0], pointer[1]);
		look = [look[0] + (target[0] - look[0]) * 0.12, look[1] + (target[1] - look[1]) * 0.12];
		face.position.set(look[0], look[1], 0);
		if (time > nextBlink) nextBlink = time + 2.5 + Math.random() * 3.5;
		const since = time - (nextBlink - 2.5);
		const blink = since >= 0 && since < 0.14 ? Math.sin((since / 0.14) * Math.PI) : 0;
		const squint = 1 - weights.talking * 0.15;
		for (const e of eyes) e.scale.y = Math.max(0.08, (1 - blink) * squint);
		draw();
	}

	const onVisibility = () => {
		if (still) return;
		cancelAnimationFrame(raf);
		raf = 0;
		if (!document.hidden) {
			last = 0;
			lastRaw = 0;
			raf = requestAnimationFrame(frame);
		}
	};
	document.addEventListener('visibilitychange', onVisibility);

	applyTheme();
	resize();
	if (still) draw();
	else raf = requestAnimationFrame(frame);

	return {
		setMood(m) {
			mood = m;
			if (still) {
				weights = blendMood(weights, m, 1);
				draw();
			}
		},
		setLevel(l) {
			level = still ? 0 : l;
		},
		setPointer(x, y) {
			pointer = [x, y];
		},
		destroy() {
			cancelAnimationFrame(raf);
			document.removeEventListener('visibilitychange', onVisibility);
			sizeObserver.disconnect();
			themeObserver.disconnect();
			scheme.removeEventListener('change', applyTheme);
			for (const g of [box, shellGeometry, coreGeometry, eyeGeometry]) g.dispose();
			for (const m of [shellMaterial, coreMaterial, eyeMaterial]) m.dispose();
			// Free the WebGL context now: browsers cap live contexts, and Home's story scene needs one
			renderer.forceContextLoss();
			renderer.dispose();
		}
	};
}
