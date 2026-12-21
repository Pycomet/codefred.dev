// Loads a VRM character (from VRoid Studio) into its own small three.js canvas and animates it:
// breathing, blinking, a head turn while listening, a tilt while thinking, and the mouth while talking.
import { AmbientLight, Clock, DirectionalLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';

export type Mood = 'idle' | 'listening' | 'thinking' | 'talking';

export interface Avatar {
	setMood(m: Mood): void;
	setMouth(w: number): void;
	destroy(): void;
}

export async function loadAvatar(canvas: HTMLCanvasElement, url: string, opts: { still: boolean }): Promise<Avatar> {
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true }); // throws without WebGL
	try {
		renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
		const scene = new Scene();
		scene.add(new AmbientLight(0xffffff, 1.6));
		const key = new DirectionalLight(0xffffff, 2.2);
		key.position.set(1, 1.5, 2);
		scene.add(key);

		const loader = new GLTFLoader();
		loader.register((parser) => new VRMLoaderPlugin(parser));
		const gltf = await loader.loadAsync(url);
		const vrm = gltf.userData.vrm as VRM | undefined;
		if (!vrm) throw new Error('Not a VRM file');
		VRMUtils.removeUnnecessaryVertices(gltf.scene);
		VRMUtils.combineSkeletons(gltf.scene);
		VRMUtils.rotateVRM0(vrm); // older VRoid exports face the other way
		scene.add(vrm.scene);

		// Arms down from the T-pose; head-and-shoulders framing
		const bone = (name: Parameters<NonNullable<VRM['humanoid']>['getNormalizedBoneNode']>[0]) =>
			vrm.humanoid?.getNormalizedBoneNode(name);
		bone('leftUpperArm')?.rotation.set(0, 0, -1.25);
		bone('rightUpperArm')?.rotation.set(0, 0, 1.25);
		vrm.update(0);
		const head = new Vector3();
		bone('head')?.getWorldPosition(head);
		const camera = new PerspectiveCamera(22, 1, 0.1, 20);
		// Centred just below the eyes: from the top of the hair to the shoulders
		camera.position.set(0, head.y + 0.02, 1.35);
		camera.lookAt(0, head.y - 0.04, 0);

		const resize = () => {
			const { clientWidth: w, clientHeight: h } = canvas;
			if (!w || !h) return;
			renderer.setSize(w, h, false);
			camera.aspect = w / h;
			camera.updateProjectionMatrix();
		};
		const observer = new ResizeObserver(() => {
			resize();
			if (still) draw();
		});
		observer.observe(canvas);
		resize();

		const { still } = opts;
		const clock = new Clock();
		let mood: Mood = 'idle';
		let mouth = 0;
		let nextBlink = 2;
		let raf = 0;

		function draw() {
			renderer.render(scene, camera);
		}
		function frame() {
			raf = requestAnimationFrame(frame);
			const dt = Math.min(clock.getDelta(), 0.05);
			const t = clock.elapsedTime;
			const em = vrm!.expressionManager;
			// Breathing and a slight sway
			const chest = bone('chest') ?? bone('spine');
			if (chest) chest.rotation.x = Math.sin(t * 1.6) * 0.015;
			const h = bone('head');
			if (h) {
				const tilt = mood === 'thinking' ? 0.12 : 0;
				const turn = mood === 'listening' ? Math.sin(t * 0.7) * 0.06 : Math.sin(t * 0.4) * 0.03;
				h.rotation.z += (tilt - h.rotation.z) * 0.08;
				h.rotation.y += (turn - h.rotation.y) * 0.08;
				h.rotation.x += ((mood === 'thinking' ? -0.08 : 0) - h.rotation.x) * 0.08;
			}
			// Blink every few seconds
			if (t > nextBlink) nextBlink = t + 2.5 + Math.random() * 3;
			const sinceBlink = t - (nextBlink - 2.5);
			em?.setValue('blink', sinceBlink >= 0 && sinceBlink < 0.15 ? Math.sin((sinceBlink / 0.15) * Math.PI) : 0);
			em?.setValue('aa', mood === 'talking' ? mouth : 0);
			vrm!.update(dt);
			draw();
		}
		if (still) draw();
		else frame();

		return {
			setMood(m) {
				mood = m;
			},
			setMouth(w) {
				mouth = still ? 0 : w;
			},
			destroy() {
				cancelAnimationFrame(raf);
				observer.disconnect();
				VRMUtils.deepDispose(vrm.scene);
				// Free the WebGL context now: browsers cap live contexts, and Home's story scene needs one
				renderer.forceContextLoss();
				renderer.dispose();
			}
		};
	} catch (e) {
		renderer.dispose();
		throw e;
	}
}
