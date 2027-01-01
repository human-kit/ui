<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { AvatarContext } from '../root/context.js';

	// The names of Svelte too: the part reads the props object itself (see `Button.Root`).
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'element',
		'children',
		'class',
		'delay',
		'role',
		'aria-label',
		'aria-hidden',
		'data-avatar-fallback',
		'data-status'
	]);

	class FallbackPart extends ElementPart {
		readonly #avatar: AvatarContext;

		constructor(
			props: Record<string | symbol, unknown>,
			avatar: AvatarContext,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, OWN_PROPS, { 'data-avatar-fallback': 'true' }, bind);
			this.#avatar = avatar;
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
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { renderWhile } from '../../primitives/render-while.svelte.js';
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
	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it.
	let { element = $bindable(), ...props }: AvatarFallbackProps = $props();

	const avatar = useAvatarContext('Avatar.Fallback');
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const part = new FallbackPart(own, avatar, (node) => writeBindable(own, 'element', node));
	// Read from the props object: a default in the destructuring is a prop signal.
	const delayOf = () => (props.delay as number | undefined) ?? 0;

	// True once `delay` has passed since the load started. It resets with each load.
	let delayPassed = $state(false);
	$effect(() => {
		const delay = delayOf();
		if (avatar.status !== 'loading' || delay <= 0) return;
		delayPassed = false;
		const timer = setTimeout(() => {
			delayPassed = true;
		}, delay);
		return () => clearTimeout(timer);
	});

	// While the image is not on the screen: at once on a failure, after `delay` while it loads.
	const shown = () =>
		avatar.status === 'error' || (avatar.status === 'loading' && (delayOf() <= 0 || delayPassed));

	// The client renders the element without a spread, and without a block (see `renderWhile`);
	// the server renders the same attributes with one. A client build drops the server copy.
	function clientRender(anchor: Node) {
		renderWhile(
			anchor,
			shown,
			(before) =>
				(clientFallback as unknown as (anchor: Node, part: () => FallbackPart) => void)(
					before,
					() => part
				),
			() => part.element,
			// The server never loads the image: it shows the fallback unless a delay holds it back.
			untrack(delayOf) <= 0,
			'data-avatar-fallback'
		);
	}

	function serverRender(renderer: unknown) {
		if (shown())
			(serverSpan as unknown as (renderer: unknown, part: FallbackPart) => void)(renderer, part);
	}

	const render = (browser ? clientRender : serverRender) as unknown as Snippet;
</script>

{#snippet clientFallback(part: FallbackPart)}
	<span data-avatar-fallback="true">{@render syncedContent(part)}</span>
{/snippet}

{@render render()}
