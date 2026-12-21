import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';
import { fetchFeed } from './src/lib/server/youtube-feed';

export default defineConfig(async ({ command, mode, isPreview }) => {
	// Videos saved at build time, shown only if YouTube fails during a refresh
	const env = loadEnv(mode, process.cwd(), '');
	const snapshot =
		command === 'build' && !isPreview
			? await fetchFeed(env.YOUTUBE_API_KEY || undefined)
			: { channelUrl: '', videos: [], shorts: [] };

	return {
		plugins: [sveltekit()],
		define: {
			__FEED_SNAPSHOT__: JSON.stringify(snapshot),
			// Talking character launcher (issue #2): baked in at build time, off unless set to "true"
			__CHARACTER_ENABLED__: JSON.stringify(env.PUBLIC_CHARACTER_ENABLED === 'true')
		},
		server: {
			port: 3000,
			strictPort: false
		},
		preview: {
			port: 3000,
			strictPort: false
		}
	};
});
