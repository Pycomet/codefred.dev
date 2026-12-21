// Small CSS 3D effects for Svelte elements (`use:tilt`, `use:rise`). Both are additive: without
// JS, with reduced motion, or (for tilt) on touch screens they do nothing and the element
// simply sits in place.

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Tilts the element toward the mouse in 3D, up to `max` degrees, and lifts it slightly */
export function tilt(node: HTMLElement, { max = 6 }: { max?: number } = {}) {
	if (reducedMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;

	let raf = 0;
	const set = (rx: number, ry: number, lift: number) => {
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(() => {
			node.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(${lift}px)`;
		});
	};
	const move = (e: PointerEvent) => {
		if (e.pointerType !== 'mouse') return;
		const r = node.getBoundingClientRect();
		const x = (e.clientX - r.left) / r.width - 0.5;
		const y = (e.clientY - r.top) / r.height - 0.5;
		set(-y * max, x * max, 12);
	};
	const leave = () => set(0, 0, 0);

	node.style.transition = 'transform 0.25s cubic-bezier(0.2, 0.7, 0.2, 1)';
	node.style.willChange = 'transform';
	node.addEventListener('pointermove', move);
	node.addEventListener('pointerleave', leave);
	return {
		destroy() {
			cancelAnimationFrame(raf);
			node.removeEventListener('pointermove', move);
			node.removeEventListener('pointerleave', leave);
			node.style.transform = node.style.transition = node.style.willChange = '';
		}
	};
}

/**
 * Flips the element up into place in 3D when it scrolls into view. Elements already on
 * screen when the page loads are left alone, so nothing visible ever blinks out.
 */
export function rise(node: HTMLElement, { delay = 0 }: { delay?: number } = {}) {
	if (reducedMotion() || !('IntersectionObserver' in window)) return;
	if (node.getBoundingClientRect().top < innerHeight) return;

	// Leaning back (bottom edge away), so the element is never wider than its slot
	const hidden = 'perspective(1200px) rotateX(-24deg) translateY(32px) scale(0.97)';
	node.style.transformOrigin = '50% 0%';
	node.style.transform = hidden;
	node.style.opacity = '0';

	const reveal = () => {
		node.style.transition = `transform 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) ${delay}ms, opacity 0.6s ease ${delay}ms`;
		node.style.transform = 'none';
		node.style.opacity = '1';
		node.addEventListener('transitionend', clear, { once: true });
	};
	// Leave no inline styles behind, so later hover effects (and tilt) own the transform
	const clear = () => {
		node.style.transition = node.style.transform = node.style.opacity = node.style.transformOrigin = '';
	};
	const observer = new IntersectionObserver(
		([entry]) => {
			if (!entry.isIntersecting) return;
			observer.disconnect();
			reveal();
		},
		{ rootMargin: '0px 0px -10% 0px' }
	);
	observer.observe(node);
	return {
		destroy() {
			observer.disconnect();
			clear();
		}
	};
}
