<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { ElementPart } from '../../primitives/element-part.js';
	import { stopRest } from '../../primitives/rest-props.svelte.js';
	import type { AvatarContext } from '../root/context.js';

	// The names of Svelte too: the part reads the props object itself (see `Button.Root`).
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'element',
		'src',
		'alt',
		'loading',
		'class',
		'crossorigin',
		'referrerpolicy',
		'decoding',
		'data-avatar-image'
	]);

	/** The `<img>`, made and put in place by `clientImage`. */
	class ImagePart extends ElementPart {
		readonly avatar: AvatarContext;

		constructor(
			props: Record<string | symbol, unknown>,
			avatar: AvatarContext,
			bind: (element: HTMLImageElement | null) => void
		) {
			super(
				props,
				OWN_PROPS,
				{ 'data-avatar-image': 'true' },
				bind as (element: HTMLElement | null) => void
			);
			this.avatar = avatar;
		}

		/** The image is on the screen once it loaded. */
		get shown() {
			return this.avatar.status === 'loaded' && !!this.props.src;
		}

		setElement(element: HTMLImageElement | null) {
			if (element === this.element) return;
			// A new `<img>` is a new element: what was applied went away with the old one.
			if (this.rest) stopRest(this);
			this.connect(element);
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

	// Cloned for each image: cheaper than making an element and setting its fixed attribute.
	let template: HTMLImageElement | undefined;

	function createImage() {
		if (!template) {
			template = document.createElement('img');
			template.setAttribute('data-avatar-image', 'true');
		}
		return template.cloneNode() as HTMLImageElement;
	}

	/**
	 * The client copy of the image: a snippet that makes the `<img>` itself, before `anchor`, once
	 * the image loaded, and takes it away when it is not loaded anymore.
	 *
	 * A page of avatars swaps the fallback for the image of each one in the same frame, often the
	 * first one. An `{#if}` block made that swap pay a branch, its bookkeeping, a `bind:this` and a
	 * template effect per image. Here it is one effect that follows whether the image shows, and
	 * one inside it that applies the attributes while it does: no element, no effect for the
	 * attributes, while the image loads. The server never renders the image (it does not load
	 * it), thus there is nothing to hydrate.
	 */
	function clientImage(anchor: { before(node: Node): void }, getPart: () => ImagePart) {
		const part = getPart();
		$effect.pre(() => {
			if (!part.shown) return;
			const image = createImage();
			// Handed over first: `sync` then sets the attributes before the image is in the page.
			untrack(() => part.setElement(image));
			$effect.pre(() => void part.sync);
			anchor.before(image);
			return () => {
				image.remove();
				part.setElement(null);
			};
		});
	}

	// The server renders no image: it does not load it.
	function serverImage() {}
</script>

<script lang="ts">
	import type { AvatarImageProps } from '../types.js';
	import { BROWSER } from 'esm-env';
	import { browser } from '../../internal/environment.js';
	import { useAvatarContext } from '../root/context.js';
	import { writeBindable } from '../../primitives/bindable.js';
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
	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it.
	let { element = $bindable(), ...props }: AvatarImageProps = $props();

	const avatar = useAvatarContext('Avatar.Image');
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const part = new ImagePart(own, avatar, (node) => writeBindable(own, 'element', node));
	// A client build drops the server copy.
	const renderImage = BROWSER ? clientImage : serverImage;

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

{@render (renderImage as unknown as Snippet<[ImagePart]>)(part)}
