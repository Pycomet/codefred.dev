# codefred.dev

Personal site for Codefred: consulting work, YouTube and Instagram, and the story behind them.
SvelteKit, every page prerendered to static HTML, deployed on Vercel.

## Updating content

Every routine update is a text edit and a push. No code changes.

| To change | Edit |
| --- | --- |
| Email, handles, booking link, "currently in" line | `src/lib/config/site.ts` |
| Add or edit a case study | `src/content/case-studies/<slug>.md` (copy an existing one; frontmatter drives the cards) |
| Personal projects under "Things I've built" | `src/lib/data/builds.ts` (own work only, no client code) |
| Instagram posts (3-6, newest first) | `src/lib/data/instagram.ts` + square image in `static/social/` |
| Video type playlists for the /content filter | `src/lib/data/channel.ts` |
| Photos on Home and About | `src/lib/data/photos.ts` + WebP files in `static/photos/` |
| Career timeline and stack | `src/lib/data/timeline.ts` |
| Testimonials (verified only, with a source link) | `src/lib/data/testimonials.ts` |
| CV | replace `static/cv/codefred-cv.pdf` |
| Colours and fonts | `src/lib/styles/tokens.css` |

New YouTube videos and Shorts appear on their own: Vercel refreshes `/content` in the
background once it is 10 minutes old, reading the channel with `YOUTUBE_API_KEY` (set in Vercel).
If YouTube is down, it shows the videos from the last deploy.

## Development

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # prerenders every page; fails on broken internal links
npm run preview      # serve the build on http://localhost:4173
npm run check:site   # checks a running preview (or BASE_URL=https://codefred.dev)
```

`PUBLIC_POSTHOG_KEY` and `PUBLIC_POSTHOG_HOST` must exist in `.env` (empty is fine).

## Automation

- `.github/workflows/ci.yml`: type check, build, site checks, external link check and
  Lighthouse (mobile, 95+) on every PR
- `.github/workflows/post-deploy.yml`: checks the live site after each production deploy

## Talking character (issue #2)

"Talk to Codefred" is a floating 3D AI agent that answers questions about Codefred's work out loud,
from the site's own content, and ends every conversation with Book a call.

- **Flags:** `PUBLIC_CHARACTER_ENABLED=true` shows the launcher (read at build time);
  `CHARACTER_ENABLED=true` turns the endpoints on (otherwise they return 404). Both stay off in
  Production until phase 2 (guardrail tests and a spend cap).
- **Keys:** `ANTHROPIC_API_KEY` (Claude Opus 5.5 answers) and `DEEPINFRA_API_KEY` (set by the
  Deep Infra Vercel Marketplace integration, for the voice).
- **Voice:** `CHARACTER_VOICE` as `model:voice`, default `hexgrad/Kokoro-82M:am_michael`.
- **The agent:** a floating orb of cubes with glowing eyes (`src/lib/character/agent.ts`, maths in
  `agent-shape.ts`), docked bottom-right by `CharacterDock.svelte`. A CSS glow stands in until it
  loads (idle on desktop, first scroll or tap on phones) and stays if WebGL is unavailable.
- **What it knows:** `src/lib/server/character/knowledge.ts`, built from the case studies, the audit
  offer, services, the timeline and testimonials. **Rules:** `prompt.ts` and `conversation.ts`.
- **Tests:** `npm test` (Vitest); `EXPECT_CHARACTER=1 node scripts/check-site.mjs` checks the launcher
  against a flag-on build.
