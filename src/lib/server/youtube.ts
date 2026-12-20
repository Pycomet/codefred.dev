// The channel's latest videos for server-rendered pages. Pages using this are cached by
// Vercel and refreshed every 10 minutes (see `youtubeIsr`), so new uploads appear without a deploy.
import { env } from '$env/dynamic/private';
import { fetchFeed, type Feed } from './youtube-feed';

// Set in vite.config.ts: the feed as it was when the site was last built
declare const __FEED_SNAPSHOT__: Feed;

/** Not cached here on purpose: a warm server would keep serving old videos. Vercel caches the page. */
export async function getFeed(): Promise<Feed> {
	const feed = await fetchFeed(env.YOUTUBE_API_KEY || undefined);
	// If YouTube fails during a refresh, show the last build's videos instead of an empty section
	return {
		...feed,
		videos: feed.videos.length ? feed.videos : __FEED_SNAPSHOT__.videos,
		shorts: feed.shorts.length ? feed.shorts : __FEED_SNAPSHOT__.shorts
	};
}

/** Route config: serve from cache, rebuild the page in the background once it is 10 minutes old */
export const youtubeIsr = { isr: { expiration: 600 } };
