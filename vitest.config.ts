import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

// Unit tests for server and browser logic. The site checks (scripts/check-site.mjs) cover rendered pages.
export default defineConfig({
	plugins: [sveltekit()],
	define: {
		__FEED_SNAPSHOT__: JSON.stringify({ channelUrl: '', videos: [], shorts: [] }),
		__CHARACTER_ENABLED__: 'false'
	},
	test: { include: ['src/**/*.test.ts'], environment: 'node' }
});
