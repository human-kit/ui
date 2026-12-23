<script lang="ts">
	import type { Snippet } from 'svelte';
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { beforeNavigate } from '$app/navigation';
	import Surface from '../surface/surface.svelte';
	import { frameRecipe } from './recipe';

	interface Props {
		class?: string;
		/** The reading pane sits at level 0 by default — the cleanest plane. */
		level?: number;
		children: Snippet;
	}

	let { class: className = '', level = 0, children }: Props = $props();

	const recipe = frameRecipe();

	// This pane — not the window — is the scroll container (the frame is a fixed
	// shell), so SvelteKit's built-in scroll handling never reaches it. On any URL
	// change (initial load, page navigation, an in-page fragment link, or back /
	// forward), scroll to the fragment if there is one — `scrollIntoView` walks
	// nested scrollers and honours the headings' `scroll-margin-top` — otherwise
	// reset the pane to the top. Reading `page.url` (a fresh object per navigation)
	// re-runs this after the new content has rendered.
	//
	// Back and forward are the exception. The browser puts the window back where it was, but
	// here the window never scrolls, so the pane remembers where it was left for each address
	// and puts the reader back there. Without this, a reader who follows a link from the middle
	// of a page and taps Back on a phone loses their place.
	let viewport = $state<HTMLElement | null>(null);
	const left: Record<string, number> = {};
	let lastUrl = page.url;
	let popped = false;

	// A change of page reaches this before the new content replaces the old one.
	beforeNavigate(({ from }) => {
		if (from && viewport) left[from.url.href] = viewport.scrollTop;
	});

	$effect(() => {
		const url = page.url;
		const previous = untrack(() => lastUrl);
		lastUrl = url;

		// A change of the fragment alone does not reach `beforeNavigate`: the pane still shows the
		// place that the reader left, and this is the last moment that it does.
		if (viewport && url.pathname === previous.pathname && url.href !== previous.href) {
			left[previous.href] = viewport.scrollTop;
		}

		const restoreTo = popped ? left[url.href] : undefined;
		popped = false;
		if (restoreTo !== undefined) {
			viewport?.scrollTo(0, restoreTo);
			return;
		}

		const target = url.hash ? document.getElementById(decodeURIComponent(url.hash.slice(1))) : null;
		if (target) target.scrollIntoView();
		else viewport?.scrollTo(0, 0);
	});
</script>

<!-- `popstate` comes before the router reads it, thus it is set before the URL changes. -->
<svelte:window onpopstate={() => (popped = true)} />

<Surface as="main" {level} class={recipe.content({ class: className })}>
	<div bind:this={viewport} class={recipe.viewport()}>
		{@render children()}
	</div>
</Surface>
