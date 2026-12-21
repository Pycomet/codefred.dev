// Drives the Home story from the scroll position: which chapter you're in (`s`, 0 to 6), the
// fix steps, the spend counter, scroll-in reveals and the 3D scene (scene.ts).
//
// Everything is additive. The page is complete as server-rendered HTML; this only animates it.
// Under reduced motion there are no reveals or counting, and the scene draws still frames.
import type { Story } from './scene';

interface Options {
	host: HTMLElement; // fixed, full-screen box for the scene's canvas
	onSceneReady: () => void;
}

export function startStoryPage(root: HTMLElement, { host, onSceneReady }: Options) {
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const chapters = [...root.querySelectorAll<HTMLElement>('[data-chapter]')];
	const steps = [...root.querySelectorAll<HTMLElement>('[data-step]')];
	const counter = root.querySelector<HTMLElement>('[data-counter]');
	const cleanups: (() => void)[] = [];
	let scene: Story | null = null;
	let s = 0;

	// --- Where are we in the story? ---------------------------------------------------------
	const measure = () => {
		const mid = innerHeight * 0.5;
		let next = 0;
		for (const el of chapters) {
			const i = Number(el.dataset.chapter);
			const r = el.getBoundingClientRect();
			// The hero counts from the top of the page; later chapters from the middle of the screen
			const p = i === 0 ? scrollY / Math.max(r.height, 1) : (mid - r.top) / Math.max(r.height, 1);
			if (p >= 0) next = i + Math.min(p, 1);
		}
		return next;
	};

	// --- Fix steps and the spend counter ----------------------------------------------------
	const stepAt = [2.15, 2.48, 2.8];
	let counted = false;
	let tween = 0;
	const from = Number(counter?.dataset.from ?? 0);
	const to = Number(counter?.dataset.to ?? 0);
	const unit = counter?.dataset.unit ?? '';
	const format = (v: number) => `$${v < 10 ? v.toFixed(1) : Math.round(v)}${unit}`;
	const count = (down: boolean) => {
		if (!counter || counted === down) return;
		counted = down;
		cancelAnimationFrame(tween);
		counter.dataset.state = down ? 'after' : 'before';
		if (reduced) return void (counter.textContent = format(down ? to : from));
		const start = performance.now();
		const [a, b] = down ? [from, to] : [to, from];
		const step = (now: number) => {
			const t = Math.min((now - start) / 1400, 1);
			const e = 1 - Math.pow(1 - t, 4);
			counter.textContent = format(a + (b - a) * e);
			if (t < 1) tween = requestAnimationFrame(step);
		};
		tween = requestAnimationFrame(step);
	};

	let queued = false;
	const update = () => {
		queued = false;
		s = measure();
		steps.forEach((el, i) => (el.dataset.active = String(s >= stepAt[i])));
		count(s >= 2.92);
		root.style.setProperty('--story', s.toFixed(3));
		scene?.set(s);
	};
	const onScroll = () => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(update);
	};
	addEventListener('scroll', onScroll, { passive: true });
	addEventListener('resize', onScroll);
	cleanups.push(() => {
		removeEventListener('scroll', onScroll);
		removeEventListener('resize', onScroll);
		cancelAnimationFrame(tween);
	});
	update();

	// --- Scroll-in reveals ------------------------------------------------------------------
	if (!reduced && 'IntersectionObserver' in window) {
		// Headings rise word by word. Screen readers get the unsplit text.
		for (const el of root.querySelectorAll<HTMLElement>('[data-words]')) {
			if (el.getBoundingClientRect().top < innerHeight || el.children.length) continue;
			const text = el.textContent ?? '';
			el.textContent = '';
			const sr = document.createElement('span');
			sr.className = 'sr-only';
			sr.textContent = text;
			const visual = document.createElement('span');
			visual.setAttribute('aria-hidden', 'true');
			text.split(/(\s+)/).forEach((part, i) => {
				if (!part.trim()) return void visual.append(part);
				const w = document.createElement('span');
				w.className = 'word';
				w.style.setProperty('--i', String(i / 2));
				w.textContent = part;
				visual.append(w);
			});
			el.append(sr, visual);
			el.dataset.reveal = '';
		}
		const pending = [...root.querySelectorAll<HTMLElement>('[data-reveal]')].filter(
			(el) => el.getBoundingClientRect().top >= innerHeight
		);
		pending.forEach((el) => (el.dataset.reveal = 'pending'));
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries) {
					if (!e.isIntersecting) continue;
					(e.target as HTMLElement).dataset.reveal = 'shown';
					io.unobserve(e.target);
				}
			},
			{ rootMargin: '0px 0px -12% 0px' }
		);
		pending.forEach((el) => io.observe(el));
		cleanups.push(() => io.disconnect());
	}

	// --- The 3D scene -----------------------------------------------------------------------
	// Desktop: once the page is idle. Phones: on the first scroll or touch, so the first view
	// stays light.
	let cancelled = false;
	const load = async () => {
		if (cancelled || scene) return;
		const { startStory } = await import('./scene');
		if (cancelled) return;
		scene = startStory(host, { still: reduced, onReady: onSceneReady });
		scene?.set(s);
	};
	if (matchMedia('(min-width: 768px)').matches) {
		const id =
			'requestIdleCallback' in window ? requestIdleCallback(load, { timeout: 2000 }) : setTimeout(load, 800);
		cleanups.push(() => ('cancelIdleCallback' in window ? cancelIdleCallback(id as number) : clearTimeout(id)));
	} else {
		const first = () => {
			removeEventListener('scroll', first);
			removeEventListener('touchstart', first);
			load();
		};
		addEventListener('scroll', first, { passive: true, once: true });
		addEventListener('touchstart', first, { passive: true, once: true });
		cleanups.push(() => {
			removeEventListener('scroll', first);
			removeEventListener('touchstart', first);
		});
	}

	return {
		setBeacon: (on: boolean) => scene?.setBeacon(on),
		destroy() {
			cancelled = true;
			cleanups.forEach((fn) => fn());
			scene?.destroy();
		}
	};
}
