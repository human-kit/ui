<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { AvatarContext } from '../root/context.js';

	// The props that the fallback renders or handles itself; the others go to the element.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'children',
		'class',
		'delay',
		'element',
		'role',
		'aria-label',
		'aria-hidden',
		'data-avatar-fallback',
		'data-status'
	]);

	class FallbackPart extends ElementPart {
		readonly #avatar: AvatarContext;
		readonly #bind: (element: HTMLElement | null) => void;

		constructor(
			props: Record<string | symbol, unknown>,
			avatar: AvatarContext,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, OWN_PROPS);
			this.#avatar = avatar;
			this.#bind = bind;
		}

		override connect(element: Element | null) {
			super.connect(element);
			this.#bind(this.element);
		}

		get attributes() {
			// `undefined` without an image: the fallback is then the content, with no name.
			const name = this.#avatar.alt;
			return {
				role: name ? 'img' : undefined,
				'aria-label': name || undefined,
				'aria-hidden': name === '' ? 'true' : undefined,
				class: this.props.class,
				'data-status': this.#avatar.status
			};
		}
	}
</script>

<script lang="ts">
	import { ssr } from '../../internal/environment.js';
	import type { AvatarFallbackProps } from '../types.js';
	import { useAvatarContext } from '../root/context.js';

	/**
	 * Avatar.Fallback — what shows in place of the image: initials, an icon, a color.
	 *
	 * It shows while the image is not on the screen. `delay` holds it back while the image
	 * loads, thus a fast image does not flash a fallback first. It shows at once when the image
	 * fails, or when there is no image.
	 *
	 * It takes the name of the image: with an `alt` on `Avatar.Image`, the fallback is a
	 * `role="img"` with that `alt` as its name, thus a screen reader hears "Ada Lovelace" and not
	 * the letters of her initials. An empty `alt` makes the fallback decorative, the same as it
	 * makes the image.
	 */
	let {
		delay = 0,
		element = $bindable<HTMLSpanElement | null>(null),
		...props
	}: AvatarFallbackProps = $props();

	const avatar = useAvatarContext('Avatar.Fallback');
	// svelte-ignore state_referenced_locally
	const part = new FallbackPart(
		props,
		avatar,
		(node) => (element = node as HTMLSpanElement | null)
	);

	// True once `delay` has passed since the load started. It resets with each load.
	let delayPassed = $state(false);
	$effect(() => {
		if (avatar.status !== 'loading' || delay <= 0) return;
		delayPassed = false;
		const timer = setTimeout(() => {
			delayPassed = true;
		}, delay);
		return () => clearTimeout(timer);
	});

	const shown = $derived(
		avatar.status === 'error' || (avatar.status === 'loading' && (delay <= 0 || delayPassed))
	);

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = ssr ? serverFallback : clientFallback;
</script>

{#snippet clientFallback(part: FallbackPart)}
	<span data-avatar-fallback={part.sync}>{@render hostContent(part)}</span>
{/snippet}

{#snippet serverFallback(part: FallbackPart)}
	<span {...part.serverAttributes} data-avatar-fallback="true">
		{@render (part.content as Snippet | undefined)?.()}
	</span>
{/snippet}

{#if shown}
	{@render render(part)}
{/if}
