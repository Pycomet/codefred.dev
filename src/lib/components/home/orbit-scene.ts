// Three.js scene for HeroOrbit.svelte, loaded on demand. Named imports so the build ships
// only the parts of three.js this uses.
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	LinearSRGBColorSpace,
	PerspectiveCamera,
	Points,
	Scene,
	ShaderMaterial,
	Sphere,
	Vector3,
	WebGLRenderer
} from 'three';

const COUNT = 1400;
const INTRO_MS = 2800;

const VERT = /* glsl */ `
	attribute vec3 aChaos;
	attribute vec3 aOrbit; // ring index, start angle, seed
	attribute float aLit;
	uniform float uTime;
	uniform float uProgress;
	uniform float uPixel;
	varying float vLit;
	varying float vSettled;

	mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
	mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }

	void main() {
		float ring = aOrbit.x;
		float seed = aOrbit.z;
		// Each point settles a little after the one before, so the order spreads through the cloud
		float delay = seed * 0.4;
		float t = clamp((uProgress - delay) / 0.6, 0., 1.);
		float p = t * t * (3. - 2. * t);

		float dir = mod(ring, 2.) < 0.5 ? 1. : -1.;
		float angle = aOrbit.y + uTime * (0.10 + ring * 0.04) * dir;
		// Three crossing orbits, 60 degrees apart, like an atom: they pass above and below the portrait
		float radius = 1.38 + ring * 0.1;
		float plane = ring < 0.5 ? 0. : (ring < 1.5 ? 1.047 : -1.047);
		vec3 orbit = rotZ(plane) * rotX(1.22) * vec3(cos(angle) * radius, sin(angle) * radius, 0.);

		vec3 drift = vec3(sin(uTime * 0.6 + seed * 40.), cos(uTime * 0.5 + seed * 25.), sin(uTime * 0.4 + seed * 60.)) * 0.08;
		vec3 pos = mix(aChaos + drift, orbit, p);

		vec4 mv = modelViewMatrix * vec4(pos, 1.);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = uPixel * mix(3.0, 2.4 + aLit * 2.2, p) * (6. / -mv.z);
		vLit = aLit;
		vSettled = p;
	}
`;

const FRAG = /* glsl */ `
	uniform vec3 uAccent;
	uniform vec3 uFaint;
	varying float vLit;
	varying float vSettled;
	void main() {
		float d = length(gl_PointCoord - 0.5);
		float edge = smoothstep(0.5, 0.15, d);
		float lit = vLit * vSettled;
		vec3 color = mix(uFaint, uAccent, lit);
		float alpha = mix(0.6, mix(0.35, 1.0, vLit), vSettled);
		gl_FragColor = vec4(color, edge * alpha);
	}
`;

export function startOrbit(host: HTMLElement, onReady: () => void): () => void {
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

	let renderer: WebGLRenderer;
	try {
		renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
	} catch {
		return () => {}; // no WebGL: the portrait stands alone
	}
	const dpr = Math.min(devicePixelRatio, 1.5);
	renderer.setPixelRatio(dpr);
	renderer.setClearColor(0x000000, 0);
	const canvas = renderer.domElement;
	canvas.setAttribute('aria-hidden', 'true');
	host.appendChild(canvas);

	const scene = new Scene();
	const camera = new PerspectiveCamera(35, 1, 0.1, 50);
	camera.position.z = 6;

	// Seeded so the cloud looks the same on every visit
	let s = 7;
	const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
	const chaos = new Float32Array(COUNT * 3);
	const orbit = new Float32Array(COUNT * 3);
	const lit = new Float32Array(COUNT);
	for (let i = 0; i < COUNT; i++) {
		// Lopsided cloud, heavier on one side: unmanaged, not a neat sphere
		const r = 1.1 + Math.pow(rand(), 0.6) * 1.5;
		const th = rand() * Math.PI * 2;
		const ph = Math.acos(2 * rand() - 1);
		chaos[i * 3] = r * Math.sin(ph) * Math.cos(th) * 1.15 + 0.2;
		chaos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.95;
		chaos[i * 3 + 2] = r * Math.cos(ph) * 0.9;
		orbit[i * 3] = i % 3;
		orbit[i * 3 + 1] = rand() * Math.PI * 2;
		orbit[i * 3 + 2] = rand();
		lit[i] = rand() < 0.34 ? 1 : 0;
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute('position', new BufferAttribute(new Float32Array(COUNT * 3), 3));
	geometry.setAttribute('aChaos', new BufferAttribute(chaos, 3));
	geometry.setAttribute('aOrbit', new BufferAttribute(orbit, 3));
	geometry.setAttribute('aLit', new BufferAttribute(lit, 1));
	geometry.boundingSphere = new Sphere(new Vector3(), 4);

	const material = new ShaderMaterial({
		vertexShader: VERT,
		fragmentShader: FRAG,
		transparent: true,
		depthWrite: false,
		uniforms: {
			uTime: { value: 0 },
			uProgress: { value: reduced ? 1 : 0 },
			uPixel: { value: dpr },
			uAccent: { value: new Color() },
			uFaint: { value: new Color() }
		}
	});
	const points = new Points(geometry, material);
	scene.add(points);

	// Colours follow the site's tokens, including the light/dark toggle
	const tokenColor = (name: string, target: Color) => {
		const [r, g, b] = getComputedStyle(document.documentElement).getPropertyValue(name).trim().split(/\s+/).map(Number);
	// The shader writes colour as-is, so pass the token through without conversion
	target.setRGB(r / 255, g / 255, b / 255, LinearSRGBColorSpace);
	};
	const applyTheme = () => {
		tokenColor('--accent', material.uniforms.uAccent.value);
		tokenColor('--ink-subtle', material.uniforms.uFaint.value);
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
		camera.aspect = width / height;
		camera.updateProjectionMatrix();
		draw();
	};
	const sizeObserver = new ResizeObserver(resize);
	sizeObserver.observe(host);

	// Pointer tilt, eased each frame. Additive: nothing depends on it
	const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
	const onPointer = (e: PointerEvent) => {
		if (e.pointerType !== 'mouse') return;
		tilt.tx = (e.clientY / innerHeight - 0.5) * 0.35;
		tilt.ty = (e.clientX / innerWidth - 0.5) * 0.5;
	};
	const onLeave = () => ((tilt.tx = 0), (tilt.ty = 0));

	function draw() {
		points.rotation.set(tilt.x, tilt.y - 0.2, 0);
		renderer.render(scene, camera);
	}

	let raf = 0;
	let visible = false;
	let started = 0;
	let last = 0;
	let clock = 0; // scene time, which stops while paused
	const frame = (now: number) => {
		raf = requestAnimationFrame(frame);
		if (!started) started = now;
		clock += Math.min(now - (last || now), 50) / 1000;
		last = now;
		const intro = Math.min((now - started) / INTRO_MS, 1);
		material.uniforms.uProgress.value = 1 - Math.pow(1 - intro, 3);
		material.uniforms.uTime.value = clock;
		tilt.x += (tilt.tx - tilt.x) * 0.05;
		tilt.y += (tilt.ty - tilt.y) * 0.05;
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

	return () => {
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
}
