// Three.js scene for CostField.svelte, loaded on demand. Named imports so the build ships
// only the parts of three.js this uses.
//
// A field of columns, one per request. On load they stand tall and jagged (an unmanaged LLM
// bill); an optimisation pass sweeps left to right and settles them low, with a few lit in
// the accent colour. Settled spend is about 8% of the starting spend, as in the lead case
// study ($60k -> $4.8k a month). The pointer raises a ripple under the cursor.
//
// Options: `dolly` swings the camera as the field scrolls past; `calm` starts settled (the
// closing bookend); `bg` names the colour token the field sits on; setBeacon() raises one
// bright column in the middle ("your project").
import {
	BoxGeometry,
	Color,
	InstancedBufferAttribute,
	InstancedBufferGeometry,
	LinearSRGBColorSpace,
	Mesh,
	PerspectiveCamera,
	Plane,
	Raycaster,
	Scene,
	ShaderMaterial,
	Vector2,
	Vector3,
	WebGLRenderer
} from 'three';

const COLS = 72;
const ROWS = 14;
const INTRO_MS = 3600;
const INTRO_DELAY_MS = 500;

const VERT = /* glsl */ `
	attribute vec3 aCell; // x, z, seed
	attribute float aLit;
	uniform float uTime;
	uniform float uProgress;
	uniform vec2 uPointer;
	uniform float uPointerAmt;
	uniform float uBeacon;
	varying float vShade;
	varying float vLit;
	varying float vFade;
	varying float vSettled;

	void main() {
		float seed = aCell.z;
		// The optimisation pass sweeps left to right
		float sweep = (aCell.x / ${COLS.toFixed(1)} + 0.5) * 0.55;
		float t = clamp((uProgress - sweep) / 0.45, 0., 1.);
		float p = t * t * (3. - 2. * t);

		float wave = sin(aCell.x * 0.42 + aCell.y * 0.7 + uTime * 1.4 + seed * 6.28) * 0.5 + 0.5;
		float spike = pow(seed, 4.) * 3.2;
		float chaos = 0.35 + wave * 1.25 + spike;
		float calm = 0.06 + aLit * (0.42 + 0.12 * sin(uTime * 0.9 + seed * 20.));
		float h = mix(chaos, calm, p);

		float d = distance(aCell.xy, uPointer);
		float bump = uPointerAmt * exp(-d * d * 0.06);
		h += bump * 1.6;
		float beacon = uBeacon * exp(-dot(aCell.xy - vec2(0.5, 1.5), aCell.xy - vec2(0.5, 1.5)) * 1.2);
		h += beacon * 3.4;

		vec3 pos = position;
		pos.y *= h;
		pos.xz += aCell.xy;

		// Flat shading from the box face: tops lit, sides darker, so depth reads without lights
		vShade = normal.y > 0.5 ? 1. : (abs(normal.x) > 0.5 ? 0.62 : 0.8);
		vLit = clamp(aLit * p + bump * 0.6 + beacon * 1.5, 0., 1.);
		vSettled = p;
		// Fade into the page at the left, right and far edges
		float halfW = ${(COLS / 2).toFixed(1)};
		vFade = (1. - smoothstep(halfW * 0.55, halfW, abs(aCell.x))) * (1. - smoothstep(0., ${(ROWS / 2).toFixed(1)}, -aCell.y) * 0.65);

		gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
	}
`;

const FRAG = /* glsl */ `
	uniform vec3 uAccent;
	uniform vec3 uFaint;
	uniform vec3 uCanvas;
	uniform vec2 uRes;
	varying float vShade;
	varying float vLit;
	varying float vFade;
	varying float vSettled;
	void main() {
		vec3 base = mix(uFaint, uAccent, vLit);
		// Unlit columns stay quiet. Sides sit closer to the page colour than tops, which reads
		// as depth in both themes without lights
		// Unsettled columns are heavy (the expensive bill); settled ones recede
		// Also fade toward the edges of the canvas itself, so a narrow frame has no hard edges
		vec2 q = gl_FragCoord.xy / uRes;
		float frame = smoothstep(0., 0.14, q.x) * smoothstep(1., 0.86, q.x) * smoothstep(1., 0.72, q.y) * smoothstep(0., 0.1, q.y);
		float strength = mix(mix(0.8, 0.3, vSettled), 1., vLit) * vShade * vFade * frame;
		gl_FragColor = vec4(mix(uCanvas, base, strength), 1.);
	}
`;

export interface FieldOptions {
	dolly?: boolean;
	calm?: boolean;
	bg?: string;
}
export interface Field {
	setBeacon(on: boolean): void;
	destroy(): void;
}

export function startCostField(host: HTMLElement, onReady: () => void, opts: FieldOptions = {}): Field {
	const { dolly = false, calm = false, bg = '--canvas' } = opts;
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

	let renderer: WebGLRenderer;
	try {
		renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
	} catch {
		return { setBeacon() {}, destroy() {} }; // no WebGL: the band stays empty and the page reads the same
	}
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
	renderer.setClearColor(0x000000, 0);
	const canvas = renderer.domElement;
	canvas.setAttribute('aria-hidden', 'true');
	host.appendChild(canvas);

	const scene = new Scene();
	const camera = new PerspectiveCamera(26, 1, 1, 120);
	camera.position.set(0, 13, 25);
	camera.lookAt(0, 0.6, 1.4);

	// Seeded so the field looks the same on every visit
	let s = 11;
	const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
	const count = COLS * ROWS;
	const cells = new Float32Array(count * 3);
	const lit = new Float32Array(count);
	for (let r = 0; r < ROWS; r++) {
		for (let c = 0; c < COLS; c++) {
			const i = r * COLS + c;
			cells[i * 3] = c - COLS / 2 + 0.5;
			cells[i * 3 + 1] = r - ROWS / 2 + 0.5;
			cells[i * 3 + 2] = rand();
			lit[i] = rand() < 0.09 ? 1 : 0;
		}
	}
	const box = new BoxGeometry(0.78, 1, 0.78).translate(0, 0.5, 0);
	const geometry = new InstancedBufferGeometry().copy(box as unknown as InstancedBufferGeometry);
	box.dispose();
	geometry.instanceCount = count;
	geometry.setAttribute('aCell', new InstancedBufferAttribute(cells, 3));
	geometry.setAttribute('aLit', new InstancedBufferAttribute(lit, 1));

	const material = new ShaderMaterial({
		vertexShader: VERT,
		fragmentShader: FRAG,
		uniforms: {
			uTime: { value: 0 },
			uProgress: { value: reduced || calm ? 1 : 0 },
			uBeacon: { value: 0 },
			uPointer: { value: new Vector2(999, 999) },
			uPointerAmt: { value: 0 },
			uAccent: { value: new Color() },
			uFaint: { value: new Color() },
			uCanvas: { value: new Color() },
			uRes: { value: new Vector2(1, 1) }
		}
	});
	const mesh = new Mesh(geometry, material);
	mesh.frustumCulled = false;
	scene.add(mesh);

	// Colours follow the site's tokens, including the light/dark toggle
	const tokenColor = (name: string, target: Color) => {
		const [r, g, b] = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
		// The shader writes colour as-is, so pass the token through without conversion
		target.setRGB(r / 255, g / 255, b / 255, LinearSRGBColorSpace);
	};
	const applyTheme = () => {
		tokenColor('--accent', material.uniforms.uAccent.value);
		tokenColor('--ink-subtle', material.uniforms.uFaint.value);
		tokenColor(bg, material.uniforms.uCanvas.value);
		draw();
	};
	const themeObserver = new MutationObserver(applyTheme);
	themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
	const scheme = matchMedia('(prefers-color-scheme: dark)');
	scheme.addEventListener('change', applyTheme);

	const resize = () => {
		const { width, height } = host.getBoundingClientRect();
		if (!width || !height) return;
		renderer.setSize(width, height, false);
		renderer.getDrawingBufferSize(material.uniforms.uRes.value);
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		draw();
	};
	const sizeObserver = new ResizeObserver(resize);
	sizeObserver.observe(host);

	// Pointer ripple: project the cursor onto the ground plane. Additive: nothing depends on it
	const raycaster = new Raycaster();
	const ground = new Plane(new Vector3(0, 1, 0), 0);
	const hit = new Vector3();
	const ndc = new Vector2();
	const target = new Vector2(999, 999);
	let over = 0;
	const onPointer = (e: PointerEvent) => {
		if (e.pointerType !== 'mouse') return;
		const rect = host.getBoundingClientRect();
		const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top - 40 && e.clientY <= rect.bottom;
		over = inside ? 1 : 0;
		if (!inside) return;
		ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
		raycaster.setFromCamera(ndc, camera);
		if (!raycaster.ray.intersectPlane(ground, hit)) return;
		target.set(hit.x, hit.z);
		// First move in: start the ripple under the cursor instead of sliding in from off-screen
		const p = material.uniforms.uPointer.value;
		if (material.uniforms.uPointerAmt.value < 0.02) p.copy(target);
	};
	const onLeave = () => (over = 0);

	// Scroll dolly: the camera swings round and drops as the field moves up the screen
	const placeCamera = () => {
		let a = 0;
		let y = 13;
		if (dolly && !reduced) {
			const rect = host.getBoundingClientRect();
			const t = Math.min(Math.max(1 - (rect.top + rect.height / 2) / innerHeight, 0), 1);
			a = (t - 0.35) * 0.55;
			y = 13 - t * 4;
		}
		camera.position.set(Math.sin(a) * 25, y, Math.cos(a) * 25);
		camera.lookAt(0, 0.6, 1.4);
	};

	function draw() {
		placeCamera();
		renderer.render(scene, camera);
	}

	let beaconTarget = 0;
	let raf = 0;
	let visible = false;
	let started = 0;
	let last = 0;
	let clock = 0; // scene time, which stops while paused
	const frame = (now: number) => {
		raf = requestAnimationFrame(frame);
		if (!started) started = now + (calm ? -INTRO_MS : INTRO_DELAY_MS);
		clock += Math.min(now - (last || now), 50) / 1000;
		last = now;
		const intro = Math.min(Math.max((now - started) / INTRO_MS, 0), 1);
		const u = material.uniforms;
		u.uProgress.value = intro < 0.5 ? 4 * intro ** 3 : 1 - (-2 * intro + 2) ** 3 / 2;
		u.uTime.value = clock;
		u.uPointer.value.lerp(target, 0.12);
		u.uPointerAmt.value += (over - u.uPointerAmt.value) * 0.08;
		u.uBeacon.value += (beaconTarget - u.uBeacon.value) * 0.07;
		draw();
	};
	const play = () => {
		if (raf || reduced || !visible || document.hidden) return;
		last = 0;
		raf = requestAnimationFrame(frame);
	};
	const pause = () => {
		cancelAnimationFrame(raf);
		raf = 0;
	};
	const onVisibility = () => (document.hidden ? pause() : play());
	const viewObserver = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		visible ? play() : pause();
	});
	viewObserver.observe(host);

	const onLost = (e: Event) => {
		e.preventDefault();
		pause();
		canvas.style.display = 'none';
	};
	canvas.addEventListener('webglcontextlost', onLost);
	document.addEventListener('visibilitychange', onVisibility);
	if (!reduced) {
		addEventListener('pointermove', onPointer, { passive: true });
		document.documentElement.addEventListener('pointerleave', onLeave);
		addEventListener('blur', onLeave);
	}

	applyTheme();
	resize();
	onReady();

	const destroy = () => {
		pause();
		viewObserver.disconnect();
		sizeObserver.disconnect();
		themeObserver.disconnect();
		scheme.removeEventListener('change', applyTheme);
		document.removeEventListener('visibilitychange', onVisibility);
		removeEventListener('pointermove', onPointer);
		document.documentElement.removeEventListener('pointerleave', onLeave);
		removeEventListener('blur', onLeave);
		canvas.removeEventListener('webglcontextlost', onLost);
		geometry.dispose();
		material.dispose();
		renderer.dispose();
		canvas.remove();
	};
	return {
		setBeacon(on: boolean) {
			beaconTarget = on ? 1 : 0;
			// Reduced motion: no animation loop, so jump straight to the end state
			if (reduced) {
				material.uniforms.uBeacon.value = beaconTarget;
				draw();
			}
		},
		destroy
	};
}
