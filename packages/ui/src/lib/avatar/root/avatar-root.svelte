<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { AvatarGroupContext } from '../group/context.js';
	import type { AvatarContext, AvatarStatus } from './context.js';

	// The props that the root renders or handles itself; the others go to the element.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'children',
		'class',
		'element',
		'onStatusChange',
		'data-avatar-root',
		'data-status',
		'data-index'
	]);

	/** The state of an avatar: the context of its parts, and the root element. */
	class AvatarState extends ElementPart implements AvatarContext {
		readonly #bind: (element: HTMLElement | null) => void;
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
			super(props, OWN_PROPS);
			this.#group = group;
			this.#groupId = groupId;
			this.#bind = bind;
		}

		override connect(element: Element | null) {
			super.connect(element);
			this.#bind(this.element);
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
	import { ssr } from '../../internal/environment.js';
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
	let { element = $bindable<HTMLSpanElement | null>(null), ...props }: AvatarRootProps = $props();

	// Registered at creation, not in an effect: the place in the group must be known before the
	// first render, or an avatar past the limit would paint once and go.
	const group = getAvatarGroupContext();
	const groupId = $props.id();
	if (group) {
		const unregister = group.register(groupId);
		$effect(() => unregister);
	}

	// svelte-ignore state_referenced_locally
	const avatar = new AvatarState(
		props,
		group,
		groupId,
		(node) => (element = node as HTMLSpanElement | null)
	);
	setAvatarContext(avatar);

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy. Only an avatar in a group can be hidden.
	const render = ssr ? serverRoot : group ? groupedRoot : clientRoot;
</script>

{#snippet clientRoot(state: AvatarState)}
	<span data-avatar-root={state.sync}>{@render hostContent(state)}</span>
{/snippet}

{#snippet groupedRoot(state: AvatarState)}
	{#if !state.hidden}
		{@render clientRoot(state)}
	{/if}
{/snippet}

{#snippet serverRoot(state: AvatarState)}
	{#if !state.hidden}
		<span {...state.serverAttributes} data-avatar-root="true">
			{@render (state.content as Snippet | undefined)?.()}
		</span>
	{/if}
{/snippet}

{@render render(avatar)}
