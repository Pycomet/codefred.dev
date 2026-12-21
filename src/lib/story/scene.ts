// The Home story's 3D scene, loaded on demand. One field of columns, one per request, that
// the page's scroll position moves through the cost-reduction case study:
//
//   s 0-1  hero and problem: a tall, jagged amber city (every request to the biggest model)
//   s 2-3  the fix, in three beats:
//          cache: 35% of columns flash and vanish (answered from a semantic cache)
//          route: the rest slide into three lanes (local model, mid-tier, GPT-4)
//          trim:  everything shortens and turns from cost amber to accent blue (structured outputs)
//   s 3-5  results, services, about: the calm system, camera pulled back, dimming
//   s 6    closing call to action: one bright column rises ("your project")
//
// Named imports so the build ships only the parts of three.js this uses.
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

const COLS = 60;
const ROWS = 16;
const CACHED = 0.35; // share of traffic answered from the cache in the case study

const VERT = /* glsl */ `
	attribute vec3 aCell;  // x, z, seed
	attribute vec3 aRoute; // lane x, lane z, tier (0 local, 1 mid-tier, 2 GPT-4)
	attribute float aCached;
	uniform float uTime;
	uniform float uChaos;
	uniform float uCache;
	uniform float uRoute;
	uniform float uTrim;
	uniform vec2 uPointer;
	uniform float uPointerAmt;
	varying float vShade;
	varying float vCost;
	varying float vFlash;
	varying float vStrength;
	varying float vFade;

	float stagger(float t, float start) { return smoothstep(start, start + 0.5, t); }

	void main() {
		float seed = aCell.z;
		float tier = aRoute.z;
		float cs = stagger(uCache, seed * 0.5);
		float rs = stagger(uRoute, fract(seed * 7.31) * 0.5);
		float ts = stagger(uTrim, fract(seed * 13.7) * 0.5);

		float wave = sin(aCell.x * 0.38 + aCell.y * 0.6 + uTime * 1.2 + seed * 6.28) * 0.5 + 0.5;
		float chaos = (0.55 + wave * 1.5 + pow(seed, 4.) * 3.8) * uChaos;
		float calm = (tier < 0.5 ? 0.24 : (tier < 1.5 ? 0.55 : 1.5)) * (1. + 0.08 * sin(uTime * 0.9 + seed * 20.));
		float h = mix(chaos, calm, ts);

		// Cached requests never reach a model: they sink and disappear
		// They flash first, then sink, then their footprint closes, so the 35% is easy to see
		float gone = aCached * cs;
		float footprint = 1. - aCached * smoothstep(0.55, 1., cs);
		h = max(h * (1. - aCached * smoothstep(0.2, 0.9, cs)), 0.001);

		vec2 xz = mix(aCell.xy, aRoute.xy, rs * (1. - aCached));
		float d = distance(xz, uPointer);
		h += uPointerAmt * exp(-d * d * 0.05) * 1.4 * footprint;

		vec3 pos = position;
		pos.y *= h;
		pos.xz *= footprint;
		pos.xz += xz;

		vShade = normal.y > 0.5 ? 1. : (abs(normal.x) > 0.5 ? 0.6 : 0.78);
		// Expensive until trimmed; the GPT-4 lane stays warm, since those requests still cost the most
		vCost = mix(1., tier > 1.5 ? 0.85 : 0., ts);
		vFlash = aCached * sin(smoothstep(0., 0.8, cs) * 3.14159);
		vStrength = mix(0.9 * (1. - gone * 0.3), tier < 0.5 ? 0.6 : (tier < 1.5 ? 0.85 : 1.), ts);
		float halfW = ${(COLS / 2).toFixed(1)};
		vFade = (1. - smoothstep(halfW * 0.6, halfW, abs(xz.x))) * (1. - smoothstep(0., ${(ROWS / 2).toFixed(1)}, -xz.y) * 0.6);

		gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
	}
`;

const FRAG = /* glsl */ `
	uniform vec3 uAccent;
	uniform vec3 uCost;
	uniform vec3 uCanvas;
	uniform vec2 uRes;
	varying float vShade;
	varying float vCost;
	varying float vFlash;
	varying float vStrength;
	varying float vFade;
	void main() {
		vec3 base = mix(mix(uAccent, uCost, vCost), uAccent, vFlash);
		vec2 q = gl_FragCoord.xy / uRes;
		float frame = smoothstep(0., 0.08, q.x) * smoothstep(1., 0.92, q.x) * smoothstep(0., 0.08, q.y);
		float strength = max(vStrength, vFlash) * vShade * vFade * frame;
		gl_FragColor = vec4(mix(uCanvas, base, strength), 1.);
	}
`;

// "Your project": one column that rises in the closing chapter
const BEACON_VERT = /* glsl */ `
	uniform float uHeight;
	varying float vShade;
	void main() {
		vec3 pos = position;
		pos.y *= uHeight;
		vShade = normal.y > 0.5 ? 1. : (abs(normal.x) > 0.5 ? 0.6 : 0.8);
		gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
	}
`;
const BEACON_FRAG = /* glsl */ `
	uniform vec3 uAccent;
	uniform vec3 uCanvas;
	varying float vShade;
	void main() { gl_FragColor = vec4(mix(uCanvas, uAccent, vShade), 1.); }
`;

// Camera stops along the story: [s, position, target]
const STOPS: [number, [number, number, number], [number, number, number]][] = [
	[0, [-6, 9, 27], [-15, 1.5, 0]],
	[1, [-4, 3.4, 15], [-8, 3.6, -4]],
	[2, [-8, 30, 11], [-8, 0, 0]],
	[2.5, [-16, 19, 22], [-8, 0, 1]],
	[3, [-6, 11, 27], [-9, 0.5, 1]],
	[4, [8, 15, 31], [-6, 0, 0]],
	[5, [18, 19, 25], [0, 0, 0]],
	[6, [-6, 5.5, 18], [-3, 2.2, 4]]
];
const BEACON_AT = new Vector3(0, 0, 6);

const smooth = (a: number, b: number, x: number) => {
	const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
	return t * t * (3 - 2 * t);
};

export interface Story {
	/** Scroll position in the story, 0 (hero) to 6 (closing call to action) */
	set(s: number): void;
	/** Raises "your project" fully while Book a call is hovered or focused */
	setBeacon(on: boolean): void;
	destroy(): void;
}

export function startStory(host: HTMLElement, opts: { still: boolean; onReady: () => void }): Story | null {
	const { still } = opts;
	let renderer: WebGLRenderer;
	try {
		renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
	} catch {
		return null; // no WebGL: the page reads the same without the scene
	}
	renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
	renderer.setClearColor(0x000000, 0);
	const canvas = renderer.domElement;
	canvas.setAttribute('aria-hidden', 'true');
	host.appendChild(canvas);

	const scene = new Scene();
	const camera = new PerspectiveCamera(32, 1, 1, 200);

	// Seeded so the field looks the same on every visit
	let seed = 23;
	const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
	const count = COLS * ROWS;
	const cell = new Float32Array(count * 3);
	const route = new Float32Array(count * 3);
	const cached = new Float32Array(count);
	const tiers: number[][] = [[], [], []];
	for (let r = 0; r < ROWS; r++) {
		for (let c = 0; c < COLS; c++) {
			const i = r * COLS + c;
			cell[i * 3] = c - COLS / 2 + 0.5;
			cell[i * 3 + 1] = r - ROWS / 2 + 0.5;
			cell[i * 3 + 2] = rand();
			if (rand() < CACHED) {
				cached[i] = 1;
				route.set([cell[i * 3], cell[i * 3 + 1], 0], i * 3);
			} else {
				// Most requests are simple; the hardest few percent need GPT-4
				const t = rand();
				tiers[t < 0.6 ? 0 : t < 0.92 ? 1 : 2].push(i);
			}
		}
	}
	// Pack each tier into its own lane, front to back, keeping columns near their original x
	let z = ROWS / 2 - 0.5;
	tiers.forEach((members, tier) => {
		const rows = Math.max(1, Math.ceil(members.length / COLS));
		members.sort((a, b) => cell[a * 3] - cell[b * 3]);
		const perRow = Math.ceil(members.length / rows);
		members.forEach((i, k) => {
			const row = k % rows;
			const col = Math.floor(k / rows);
			route.set([col - perRow / 2 + 0.5, z - row, tier], i * 3);
		});
		z -= rows + 1.2;
	});

	const box = new BoxGeometry(0.8, 1, 0.8).translate(0, 0.5, 0);
	const geometry = new InstancedBufferGeometry().copy(box as unknown as InstancedBufferGeometry);
	geometry.instanceCount = count;
	geometry.setAttribute('aCell', new InstancedBufferAttribute(cell, 3));
	geometry.setAttribute('aRoute', new InstancedBufferAttribute(route, 3));
	geometry.setAttribute('aCached', new InstancedBufferAttribute(cached, 1));

	const colors = { uAccent: { value: new Color() }, uCost: { value: new Color() }, uCanvas: { value: new Color() } };
	const material = new ShaderMaterial({
		vertexShader: VERT,
		fragmentShader: FRAG,
		uniforms: {
			...colors,
			uTime: { value: 0 },
			uChaos: { value: 1 },
			uCache: { value: 0 },
			uRoute: { value: 0 },
			uTrim: { value: 0 },
			uPointer: { value: new Vector2(999, 999) },
			uPointerAmt: { value: 0 },
			uRes: { value: new Vector2(1, 1) }
		}
	});
	const field = new Mesh(geometry, material);
	field.frustumCulled = false;
	scene.add(field);

	const beaconMaterial = new ShaderMaterial({
		vertexShader: BEACON_VERT,
		fragmentShader: BEACON_FRAG,
		uniforms: { uHeight: { value: 0.001 }, uAccent: colors.uAccent, uCanvas: colors.uCanvas }
	});
	const beacon = new Mesh(box, beaconMaterial);
	beacon.position.copy(BEACON_AT);
	beacon.scale.set(1.1, 1, 1.1);
	scene.add(beacon);

	// Colours follow the site's tokens, including the light/dark toggle
	const tokenColor = (name: string, target: Color) => {
		const [r, g, b] = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
		// The shaders write colour as-is, so pass the token through without conversion
		target.setRGB(r / 255, g / 255, b / 255, LinearSRGBColorSpace);
	};
	const applyTheme = () => {
		tokenColor('--accent', colors.uAccent.value);
		tokenColor('--cost', colors.uCost.value);
		tokenColor('--canvas', colors.uCanvas.value);
		if (still) draw();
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
		// Narrow screens: pull back so the field still reads
		camera.fov = width < 768 ? 46 : 32;
		camera.updateProjectionMatrix();
		if (still) draw();
	};
	const sizeObserver = new ResizeObserver(resize);
	sizeObserver.observe(host);

	// Pointer ripple across the field. Additive: nothing depends on it
	const raycaster = new Raycaster();
	const ground = new Plane(new Vector3(0, 1, 0), 0);
	const hit = new Vector3();
	const ndc = new Vector2();
	const pointer = new Vector2(999, 999);
	let over = 0;
	const onPointer = (e: PointerEvent) => {
		if (e.pointerType !== 'mouse') return;
		ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
		raycaster.setFromCamera(ndc, camera);
		over = raycaster.ray.intersectPlane(ground, hit) && hit.distanceTo(camera.position) < 80 ? 1 : 0;
		if (!over) return;
		if (material.uniforms.uPointerAmt.value < 0.02) material.uniforms.uPointer.value.set(hit.x, hit.z);
		pointer.set(hit.x, hit.z);
	};
	const onLeave = () => (over = 0);

	// Story position, eased toward the scroll position each frame
	let target = 0;
	let s = 0;
	let beaconHover = 0;
	let beaconNow = 0;
	const pos = new Vector3();
	const look = new Vector3();
	const a = new Vector3();
	const b = new Vector3();

	const place = () => {
		let i = 0;
		while (i < STOPS.length - 2 && s > STOPS[i + 1][0]) i++;
		const [s0, p0, t0] = STOPS[i];
		const [s1, p1, t1] = STOPS[i + 1];
		const t = smooth(s0, s1, s);
		pos.copy(a.fromArray(p0)).lerp(b.fromArray(p1), t);
		look.copy(a.fromArray(t0)).lerp(b.fromArray(t1), t);
		// A slow drift so the calm chapters are never frozen
		if (!still) pos.x += Math.sin(clock * 0.15) * 0.8;
		camera.position.copy(pos);
		camera.lookAt(look);

		const u = material.uniforms;
		u.uChaos.value = 1 + smooth(0.3, 1, s) * 0.45;
		u.uCache.value = smooth(2.0, 2.3, s);
		u.uRoute.value = smooth(2.33, 2.63, s);
		u.uTrim.value = smooth(2.66, 2.95, s);
		beaconMaterial.uniforms.uHeight.value = Math.max(beaconNow * 5, 0.001);
		// Fade the scene back while the services and about chapters are read over it
		host.style.opacity = String(1 - smooth(3.4, 4, s) * 0.45 - smooth(4.4, 5, s) * 0.3 + smooth(5.4, 6, s) * 0.75);
	};

	let raf = 0;
	let last = 0;
	let clock = 0;
	function draw() {
		place();
		renderer.render(scene, camera);
	}
	const frame = (now: number) => {
		raf = requestAnimationFrame(frame);
		const dt = Math.min(now - (last || now), 50) / 1000;
		last = now;
		clock += dt;
		s += (target - s) * Math.min(dt * 5, 1);
		const beaconTarget = Math.max(smooth(5.5, 6, s), beaconHover);
		beaconNow += (beaconTarget - beaconNow) * Math.min(dt * 4, 1);
		const u = material.uniforms;
		u.uTime.value = clock;
		u.uPointer.value.lerp(pointer, 0.12);
		u.uPointerAmt.value += (over - u.uPointerAmt.value) * 0.08;
		draw();
	};
	const play = () => {
		if (raf || still || document.hidden) return;
		last = 0;
		raf = requestAnimationFrame(frame);
	};
	const pause = () => {
		cancelAnimationFrame(raf);
		raf = 0;
	};
	const onVisibility = () => (document.hidden ? pause() : play());

	const onLost = (e: Event) => {
		e.preventDefault();
		pause();
		canvas.style.display = 'none';
	};
	canvas.addEventListener('webglcontextlost', onLost);
	document.addEventListener('visibilitychange', onVisibility);
	if (!still) {
		addEventListener('pointermove', onPointer, { passive: true });
		document.documentElement.addEventListener('pointerleave', onLeave);
		addEventListener('blur', onLeave);
	}

	applyTheme();
	resize();
	draw();
	play();

	opts.onReady();

	// Still mode (reduced motion): redraw only when something changes, with no easing
	const redrawStill = () => {
		if (!still) return;
		s = target;
		beaconNow = Math.max(smooth(5.5, 6, s), beaconHover);
		draw();
	};
	return {
		set(next: number) {
			target = next;
			redrawStill();
		},
		setBeacon(on: boolean) {
			beaconHover = on ? 1 : 0;
			redrawStill();
		},
		destroy() {
			pause();
			sizeObserver.disconnect();
			themeObserver.disconnect();
			scheme.removeEventListener('change', applyTheme);
			document.removeEventListener('visibilitychange', onVisibility);
			removeEventListener('pointermove', onPointer);
			document.documentElement.removeEventListener('pointerleave', onLeave);
			removeEventListener('blur', onLeave);
			canvas.removeEventListener('webglcontextlost', onLost);
			geometry.dispose();
			box.dispose();
			material.dispose();
			beaconMaterial.dispose();
			renderer.dispose();
			canvas.remove();
		}
	};
}
