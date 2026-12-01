<script lang="ts">
	import { untrack } from 'svelte';
	import type { AvatarImageProps } from '../types.js';
	import { browser } from '../../internal/environment.js';
	import { useAvatarContext } from '../root/context.js';

	/**
	 * Avatar.Image — the picture.
	 *
	 * It loads the image off the screen first, and it renders the `<img>` once the image is
	 * there: a broken image icon, or a blank box, never shows. Without a `src`, or when the
	 * image fails, the status is `error` and `Avatar.Fallback` shows in its place. With
	 * `loading="lazy"`, the load waits for the root to come into view.
	 */
	let {
		src,
		alt,
		loading = 'eager',
		class: className = '',
		element = $bindable<HTMLImageElement | null>(null),
		crossorigin,
		referrerpolicy,
		...restProps
	}: AvatarImageProps = $props();

	const avatar = useAvatarContext('Avatar.Image');

	// The fallback takes the name of the image, thus a failed image is not a nameless avatar.
	// Set once during setup too, so the fallback has its name on its first render.
	untrack(() => avatar.setAlt(alt));
	$effect(() => {
		const name = alt;
		untrack(() => avatar.setAlt(name));
		return () => avatar.setAlt(undefined);
	});

	const canObserve = typeof IntersectionObserver !== 'undefined';

	// A lazy image waits for the root to come into view. Without an observer, it loads at once.
	let inView = $state(untrack(() => loading !== 'lazy') || !canObserve);
	$effect(() => {
		const root = avatar.element;
		if (loading !== 'lazy' || !root || !canObserve) {
			inView = true;
			return;
		}
		inView = false;
		const observer = new IntersectionObserver((entries) => {
			if (entries.some((entry) => entry.isIntersecting)) {
				inView = true;
				observer.disconnect();
			}
		});
		observer.observe(root);
		return () => observer.disconnect();
	});

	function startLoad(source: string) {
		// The same request the `<img>` makes, thus the browser serves the `<img>` from its cache.
		const loader = new Image();
		if (crossorigin !== undefined && crossorigin !== null) loader.crossOrigin = crossorigin;
		if (referrerpolicy) loader.referrerPolicy = referrerpolicy;
		loader.onload = () => avatar.setStatus('loaded');
		loader.onerror = () => avatar.setStatus('error');
		loader.src = source;
		// An image from the cache is complete at once: no `loading` frame for the fallback.
		untrack(() => {
			if (loader.complete && loader.naturalWidth > 0) avatar.setStatus('loaded');
			else avatar.setStatus('loading');
		});
		return loader;
	}

	// The first load starts during setup, not in the effect: an image already in the cache is
	// then `loaded` before the first render, and the fallback never mounts only to go at once.
	let initialLoad = null as { source: string; loader: HTMLImageElement } | null;
	if (browser) {
		untrack(() => {
			if (!src) avatar.setStatus('error');
			else if (inView) initialLoad = { source: src, loader: startLoad(src) };
		});
	}

	// The status is set in `untrack`: the setter reads the status to skip a repeat, and a read
	// here would make the load depend on its own result.
	$effect(() => {
		const source = src;
		const visible = inView;
		const pending = initialLoad;
		initialLoad = null;
		const reused = pending && pending.source === source && visible ? pending.loader : null;
		if (!source) {
			untrack(() => avatar.setStatus('error'));
			return;
		}
		if (!visible) {
			untrack(() => avatar.setStatus('loading'));
			return;
		}
		const loader = reused ?? startLoad(source);
		return () => {
			loader.onload = null;
			loader.onerror = null;
		};
	});
</script>

{#if avatar.status === 'loaded' && src}
	<!-- `decoding="async"` lets the frame paint while the image decodes: a page of avatars
	     waited for every decode before its first paint. A `decoding` prop replaces it. -->
	<img
		decoding="async"
		{...restProps}
		bind:this={element}
		{src}
		{alt}
		{crossorigin}
		{referrerpolicy}
		class={className}
		data-avatar-image="true"
	/>
{/if}
