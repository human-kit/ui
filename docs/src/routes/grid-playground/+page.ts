import type { Seo } from '$lib/docs/seo.js';

// The page keeps what the reader marked in the browser, so the server has nothing to draw.
export const ssr = false;
export const prerender = false;

export const load = () =>
	({
		seo: {
			title: 'Grid playground · human-kit',
			description:
				'A page to try each function of the Grid component, with a list of what must happen.',
			noindex: true
		} satisfies Seo
	}) as { seo: Seo };
