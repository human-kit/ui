<script lang="ts" module>
	import { ElementPart } from '../../primitives/element-part.js';
	import { stopRest } from '../../primitives/rest-props.svelte.js';

	// The props that the image renders or handles itself; the others go to the element.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'src',
		'alt',
		'loading',
		'class',
		'element',
		'crossorigin',
		'referrerpolicy',
		'decoding',
		'data-avatar-image'
	]);

	/** The `<img>`. It has no children: `bind:this` hands it over, after the template effect. */
	class ImagePart extends ElementPart {
		readonly #bind: (element: HTMLImageElement | null) => void;

		constructor(
			props: Record<string | symbol, unknown>,
			bind: (element: HTMLImageElement | null) => void
		) {
			super(props, OWN_PROPS);
			this.#bind = bind;
		}

		setElement(element: HTMLImageElement | null) {
			if (element === this.element) return;
			// A new `<img>` is a new element: what was applied went away with the old one.
			if (this.rest) stopRest(this);
			this.connect(element);
			this.#bind(element);
			if (element) void this.sync;
		}

		get attributes() {
			const props = this.props;
			// `decoding="async"` lets the frame paint while the image decodes: a page of avatars
			// waited for every decode before its first paint. A `decoding` prop replaces it.
			return {
				decoding: props.decoding ?? 'async',
				src: props.src,
				alt: props.alt,
				crossorigin: props.crossorigin,
				referrerpolicy: props.referrerpolicy,
				class: props.class
			};
		}
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import type { AvatarImageProps } from '../types.js';
	import { browser, ssr } from '../../internal/environment.js';
	import { useAvatarContext } from '../root/context.js';
	import { loadImage } from './image-loader.js';

	/**
	 * Avatar.Image — the picture.
	 *
	 * It loads the image off the screen first, and it renders the `<img>` once the image is
	 * there: a broken image icon, or a blank box, never shows. Without a `src`, or when the
	 * image fails, the status is `error` and `Avatar.Fallback` shows in its place. With
	 * `loading="lazy"`, the load waits for the root to come into view. Avatars of the same image
	 * share one load (see `loadImage`).
	 */
	let { element = $bindable<HTMLImageElement | null>(null), ...props }: AvatarImageProps = $props();

	const avatar = useAvatarContext('Avatar.Image');
	// svelte-ignore state_referenced_locally
	const part = new ImagePart(props, (node) => (element = node));
	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const renderImage = ssr ? serverImage : clientImage;

	// The fallback takes the name of the image, thus a failed image is not a nameless avatar. The
	// root reads it through this getter, set during setup, thus the fallback has its name on its
	// first render and a new `alt` reaches it with no effect. A context made outside of
	// `Avatar.Root` can lack `setAltSource`: it gets the value once, and again with each load.
	const getAlt = () => props.alt;
	function shareAlt(source: (() => string | undefined) | undefined) {
		if (avatar.setAltSource) avatar.setAltSource(source);
		else avatar.setAlt(source?.());
	}
	untrack(() => shareAlt(getAlt));

	const canObserve = typeof IntersectionObserver !== 'undefined';
	// A lazy image waits for the root to come into view. Without an observer, it loads at once.
	// Once in view, it stays in view.
	let inView = $state(untrack(() => props.loading !== 'lazy') || !canObserve);

	const setStatus = (status: 'loading' | 'loaded' | 'error') => avatar.setStatus(status);

	function startLoad(source: string) {
		const load = loadImage(source, props.crossorigin, props.referrerpolicy, setStatus);
		avatar.setStatus(load.status);
		return { source, stop: load.stop };
	}

	// The first load starts during setup, not in the effect: an image already in the cache is
	// then `loaded` before the first render, and the fallback never mounts only to go at once.
	let initialLoad = null as { source: string; stop: () => void } | null;
	if (browser) {
		untrack(() => {
			if (!props.src) avatar.setStatus('error');
			else if (inView) initialLoad = startLoad(props.src);
		});
	}

	// One effect for the load, the wait for the view, and the name. The status is set in
	// `untrack`: the setter reads the status to skip a repeat, and a read here would make the
	// load depend on its own result.
	$effect(() => {
		const source = props.src;
		const lazy = props.loading === 'lazy';
		const visible = inView || !lazy || !canObserve;
		const root = lazy ? avatar.element : null;
		// Read for the load: a new request option is a new load.
		void props.crossorigin;
		void props.referrerpolicy;
		const pending = initialLoad;
		initialLoad = null;
		untrack(() => shareAlt(getAlt));
		let load: { stop: () => void } | null = null;
		let observer: IntersectionObserver | null = null;
		if (!source) {
			untrack(() => avatar.setStatus('error'));
		} else if (!visible) {
			untrack(() => avatar.setStatus('loading'));
			if (root) {
				observer = new IntersectionObserver((entries) => {
					if (entries.some((entry) => entry.isIntersecting)) {
						observer?.disconnect();
						inView = true;
					}
				});
				observer.observe(root);
			}
		} else if (pending && pending.source === source) {
			load = pending;
		} else {
			load = untrack(() => startLoad(source));
		}
		if (pending && load !== pending) pending.stop();
		return () => {
			observer?.disconnect();
			load?.stop();
			shareAlt(undefined);
		};
	});
</script>

{#snippet clientImage(part: ImagePart)}
	<!-- `sync` sets `src` and `alt` (see `ImagePart`). -->
	<!-- svelte-ignore a11y_missing_attribute -->
	<img
		bind:this={() => part.element as HTMLImageElement | null, (node) => part.setElement(node)}
		data-avatar-image={part.sync}
	/>
{/snippet}

{#snippet serverImage(part: ImagePart)}
	<img {...part.serverAttributes} data-avatar-image="true" />
{/snippet}

{#if avatar.status === 'loaded' && props.src}
	{@render renderImage(part)}
{/if}
