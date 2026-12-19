<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { AvatarGroupContext } from '../group/context.js';
	import type { AvatarContext, AvatarStatus } from './context.js';

	// The names of Svelte too: the root reads the props object itself (see `Button.Root`).
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'element',
		'children',
		'class',
		'onStatusChange',
		'data-avatar-root',
		'data-status',
		'data-index'
	]);

	/** The state of an avatar: the context of its parts, and the root element. */
	class AvatarState extends ElementPart implements AvatarContext {
		readonly #group: AvatarGroupContext | undefined;
		readonly #groupId: string;
		#status = $state<AvatarStatus>('loading');
		#altSource = $state.raw<(() => string | undefined) | undefined>(undefined);

		constructor(
			props: Record<string | symbol, unknown>,
			group: AvatarGroupContext | undefined,
			groupId: string,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, OWN_PROPS, { 'data-avatar-root': 'true' }, bind);
			this.#group = group;
			this.#groupId = groupId;
		}

		get attributes() {
			return {
				class: this.props.class,
				'data-status': this.#status,
				'data-index': this.index
			};
		}

		get status() {
			return this.#status;
		}
		setStatus(next: AvatarStatus) {
			if (this.#status === next) return;
			this.#status = next;
			(this.props.onStatusChange as ((status: AvatarStatus) => void) | undefined)?.(next);
		}
		get alt() {
			return this.#altSource?.();
		}
		setAlt(next: string | undefined) {
			this.#altSource = next === undefined ? undefined : () => next;
		}
		setAltSource(source: (() => string | undefined) | undefined) {
			if (this.#altSource !== source) this.#altSource = source;
		}

		/** The place of the avatar in its group, or `undefined` outside of a group. */
		get index() {
			const index = this.#group ? this.#group.indexOf(this.#groupId) : -1;
			return index < 0 ? undefined : index;
		}
		/** Past the `max` of the group: the avatar renders nothing, and loads no image. */
		get hidden() {
			const group = this.#group;
			return group !== undefined && group.indexOf(this.#groupId) >= group.max;
		}
	}
</script>

<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { renderWhile } from '../../primitives/render-while.svelte.js';
	import type { AvatarRootProps } from '../types.js';
	import { getAvatarGroupContext } from '../group/context.js';
	import { setAvatarContext } from './context.js';

	/**
	 * Avatar.Root — a picture of a person or a thing, with a fallback for when the picture is
	 * not there.
	 *
	 * It holds the status of the image and gives it to the parts: `Avatar.Image` shows once the
	 * image is on the screen, and `Avatar.Fallback` shows while it is not. The root is a plain
	 * `<span>` with no role: the name is on the image as `alt`, or on the fallback as text.
	 *
	 * In an `Avatar.Group`, it takes a place in the order, and it renders nothing past the
	 * `max` of the group: a hidden avatar loads no image.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it.
	let { element = $bindable(), ...props }: AvatarRootProps = $props();

	// Registered at creation, not in an effect: the place in the group must be known before the
	// first render, or an avatar past the limit would paint once and go.
	const group = getAvatarGroupContext();
	const groupId = $props.id();
	if (group) {
		const unregister = group.register(groupId);
		$effect(() => unregister);
	}

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const avatar = new AvatarState(own, group, groupId, (node) =>
		writeBindable(own, 'element', node)
	);
	setAvatarContext(avatar);

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy. Only an avatar in a group can be hidden, and
	// the client renders it without a block (see `renderWhile`).
	const renderElement = browser ? clientRoot : serverSpan;
	function groupedClient(anchor: Node, getState: () => AvatarState) {
		renderWhile(
			anchor,
			() => !avatar.hidden,
			(before) => (clientRoot as unknown as typeof groupedClient)(before, getState),
			() => avatar.element,
			!untrack(() => avatar.hidden)
		);
	}
	function groupedServer(renderer: unknown, state: AvatarState) {
		if (!state.hidden) (serverSpan as unknown as typeof groupedServer)(renderer, state);
	}
	const render = group
		? ((browser ? groupedClient : groupedServer) as unknown as Snippet<[AvatarState]>)
		: renderElement;
</script>

{#snippet clientRoot(state: AvatarState)}
	<span data-avatar-root="true">{@render syncedContent(state)}</span>
{/snippet}

{@render render(avatar)}
