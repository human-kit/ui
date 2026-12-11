<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { BROWSER } from 'esm-env';
	import { writeBindable } from '../../primitives/bindable.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { getRatingValueFromPointer, snapRatingValue } from '../root/rating-utils.js';
	import type { RatingContext } from '../root/context.js';
	import type { RatingItemRenderState } from '../types.js';

	type Handler = ((event: Event) => void) | undefined;

	// The attributes that the item renders over a prop of the same name, as its spread did, and
	// the props it handles itself; the others go to the element as they are. The names of Svelte
	// too: the item reads the props object itself.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'element',
		'children',
		'index',
		'class',
		'style',
		'onpointerdown',
		'onpointerenter',
		'onpointermove',
		'onkeydown',
		'id',
		'role',
		'tabindex',
		'aria-checked',
		'aria-label',
		'aria-disabled',
		'data-rating-item',
		'data-index',
		'data-value',
		'data-selected',
		'data-highlighted',
		'data-partial',
		'data-disabled',
		'data-readonly',
		'data-dragging',
		'data-focused',
		'data-focus-visible'
	]);

	// The state of an item, on its element: the shared handler finds it there.
	const STATE = Symbol('rating item state');

	/**
	 * One item: its attributes follow the rating from one effect, with no signal, no derived
	 * and no listener of its own. A page of ratings mounts them by the five.
	 */
	class ItemPart extends ElementPart {
		readonly ctx: RatingContext;
		readonly index: number;
		readonly value: number;
		#style: string | undefined;
		// The `pointerenter` listener that runs a prop `onpointerenter` before the preview.
		#enterListener = false;
		stopFocusVisible: (() => void) | null = null;

		constructor(
			props: Record<string | symbol, unknown>,
			ctx: RatingContext,
			index: number,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, OWN_PROPS, undefined, bind);
			this.ctx = ctx;
			this.index = index;
			this.value = index + 1;
		}

		get fill() {
			return this.ctx.getItemFill(this.value);
		}

		get focused() {
			return this.ctx.focusedIndex === this.index;
		}

		/** What the `children` snippet gets: a new object on each read, as the old derived was. */
		get renderState(): RatingItemRenderState {
			const fill = this.fill;
			return {
				value: this.value,
				index: this.index,
				fill,
				selected: this.ctx.value === this.value,
				highlighted: fill > 0,
				focused: this.focused
			};
		}

		/** The inline style: the fill, the value, the proximity of a drag, and the prop. */
		get style() {
			const ctx = this.ctx;
			const proximity = ctx.getItemProximity(this.index);
			const style = this.props.style;
			// The root explains the choice of `none`. A disabled or read-only item lets a swipe
			// scroll the page.
			return (
				`--rating-item-fill: ${this.fill}; --rating-item-value: ${this.value};` +
				`${proximity === null ? '' : ` --rating-item-proximity: ${proximity};`}` +
				`${!ctx.isDisabled && !ctx.isReadOnly ? ' touch-action: none;' : ''}${style ? ` ${style}` : ''}`
			);
		}

		override get attributes() {
			const ctx = this.ctx;
			const props = this.props;
			const value = this.value;
			const radio = ctx.isRadioGroup;
			const fill = this.fill;
			const focused = this.focused;
			const tabIndex = ctx.getItemTabIndex(value);
			return {
				id: ctx.getItemId(this.index),
				role: radio ? 'radio' : 'presentation',
				tabindex: tabIndex ?? undefined,
				'aria-checked': radio ? ctx.value === value : undefined,
				'aria-label': radio
					? ((props['aria-label'] as string | undefined) ?? ctx.getItemLabel(value))
					: undefined,
				'aria-disabled': radio && ctx.isDisabled ? true : undefined,
				// As Svelte renders a `class`: no attribute on the client for an empty class, and an
				// empty one on the server. The client sets the style itself (see `sync`).
				class: (props.class as string | undefined) || (BROWSER ? undefined : ''),
				style: BROWSER ? undefined : this.style,
				'data-rating-item': 'true',
				'data-index': this.index,
				'data-value': value,
				'data-selected': ctx.value === value || undefined,
				'data-highlighted': fill > 0 || undefined,
				'data-partial': (fill > 0 && fill < 1) || undefined,
				'data-disabled': ctx.isDisabled || undefined,
				'data-readonly': ctx.isReadOnly || undefined,
				'data-dragging': ctx.isDragging || undefined,
				'data-focused': focused || undefined,
				'data-focus-visible': (focused && ctx.isFocusVisible) || undefined
			};
		}

		/**
		 * Sets the style through `cssText`, as Svelte does: the browser writes the attribute back
		 * in its own form. A prop `onpointerenter` gets its own listener, to run before the
		 * preview as it did.
		 */
		override get sync(): undefined {
			void super.sync;
			const element = this.element;
			if (!element) return undefined;
			const style = this.style;
			if (style !== this.#style) {
				this.#style = style;
				element.style.cssText = style;
			}
			const enter = !!this.props.onpointerenter;
			if (enter !== this.#enterListener) {
				this.#enterListener = enter;
				if (enter) element.addEventListener('pointerenter', handleItemEvent);
				else element.removeEventListener('pointerenter', handleItemEvent);
			}
			return undefined;
		}

		connect(element: Element | null, from?: Element) {
			if (element) (element as Element & { [STATE]?: ItemPart })[STATE] = this;
			else if (this.#enterListener && from) {
				from.removeEventListener('pointerenter', handleItemEvent);
				this.#enterListener = false;
			}
			super.connect(element, from);
		}

		/** The value the pointer is on: the whole item, or the part of it under the pointer. */
		previewValue(event: PointerEvent): number {
			const ctx = this.ctx;
			const element = this.element;
			if (ctx.precision === 1 || !element) return this.value;
			const inside = getRatingValueFromPointer(event.clientX, element.getBoundingClientRect(), {
				count: 1,
				precision: ctx.precision,
				rtl: ctx.isRtl
			});
			return snapRatingValue(this.value - 1 + inside, ctx.count, ctx.precision);
		}
	}

	/**
	 * The `pointerenter` of the items, from one listener in the capture phase on the root: an
	 * item pays no listener of its own. An item with a prop `onpointerenter` has its own
	 * listener instead, which runs the prop first (see `sync`).
	 */
	export function handleItemEnter(event: Event) {
		const part = (event.target as (EventTarget & { [STATE]?: ItemPart }) | null)?.[STATE];
		if (part && !part.props.onpointerenter) enter(part, event as PointerEvent);
	}

	/**
	 * The handler of every event of every item, delegated by Svelte: an item pays no listener.
	 * `focusin` and `focusout` stand for `focus` and `blur`, which Svelte cannot delegate. A
	 * prop `onfocus` or `onblur` still runs first, as the browser fires `focus` before
	 * `focusin`.
	 */
	function handleItemEvent(this: HTMLElement, event: Event) {
		// eslint-disable-next-line @typescript-eslint/no-this-alias -- the element the handler runs for
		const node: HTMLElement = this;
		const part = (node as HTMLElement & { [STATE]?: ItemPart })[STATE];
		if (!part) return;
		const ctx = part.ctx;
		const props = part.props;
		switch (event.type) {
			case 'pointerdown':
				(props.onpointerdown as Handler)?.(event);
				if (event.defaultPrevented) return;
				ctx.pressItem(part.value, event as PointerEvent);
				return;
			case 'pointerenter':
				(props.onpointerenter as Handler)?.(event);
				enter(part, event as PointerEvent);
				return;
			case 'pointermove': {
				(props.onpointermove as Handler)?.(event);
				// A move inside one item changes the preview only at a precision below 1, where the
				// two halves of the item are two values.
				const pointer = event as PointerEvent;
				if (pointer.pointerType === 'touch' || ctx.precision === 1) return;
				ctx.setHoverValue(part.previewValue(pointer));
				return;
			}
			case 'keydown': {
				(props.onkeydown as Handler)?.(event);
				if (event.defaultPrevented || (event as KeyboardEvent).key !== ' ') return;
				// The arrows move the value and carry the focus with them, thus Space has work to do
				// only when the focus sits on an item that is not the value: an empty rating.
				event.preventDefault();
				event.stopPropagation();
				if (ctx.setValue(part.value, { reason: 'keyboard', event })) {
					ctx.commitValue({ reason: 'keyboard', event });
				}
				return;
			}
			case 'focusin':
				if (event.target !== node) return;
				trackInteractionModality(event, node);
				ctx.setItemFocus(part.index, true);
				ctx.setFocusVisible(shouldShowFocusVisible(node));
				// The focus ring must appear when a pointer press is followed by a key press, and the
				// modality alone changes there: no focus event fires to re-read it.
				part.stopFocusVisible?.();
				part.stopFocusVisible = followFocusVisible(node, (visible) => {
					if (ctx.focusedIndex === part.index) ctx.setFocusVisible(visible);
				});
				return;
			case 'focusout':
				if (event.target !== node) return;
				part.stopFocusVisible?.();
				part.stopFocusVisible = null;
				ctx.setItemFocus(part.index, false);
				return;
		}
	}

	function enter(part: ItemPart, event: PointerEvent) {
		// A finger has no preview: it is on the item only while it presses it, and the leave that
		// ends a preview does not come from each browser.
		if (event.pointerType === 'touch') return;
		part.ctx.setHoverValue(part.previewValue(event));
	}

	/**
	 * The only child of the client `<span>`: its content, with the render state as the argument,
	 * then the effect that applies its attributes. The content renders inside the effect that
	 * hands the element over, as `hostContent` does it.
	 */
	const clientContent = ((anchor: Node, getPart: () => ItemPart) => {
		const part = getPart();
		const element = anchor.parentNode as Element;
		const getState = () => part.renderState;
		let rendered = false;
		$effect.pre(() => {
			const snippet = part.content as ((anchor: Node, arg: () => unknown) => void) | undefined;
			untrack(() => {
				if (rendered) {
					// A different snippet: its effects are already destroyed, so only the nodes remain.
					element.textContent = '';
					anchor = element.appendChild(element.ownerDocument.createComment(''));
				}
				rendered = true;
				part.connect(element);
				snippet?.(anchor, getState);
			});
			return () => part.connect(null, element);
		});
		$effect.pre(() => void part.sync);
	}) as unknown as Snippet<[ItemPart]>;

	function serverContent(renderer: unknown, part: ItemPart) {
		(part.content as ((renderer: unknown, state: unknown) => void) | undefined)?.(
			renderer,
			part.renderState
		);
	}

	function serverAttributes(part: ItemPart): Record<string, unknown> {
		return { ...serverRest(part.props as Record<string, unknown>, OWN_PROPS), ...part.attributes };
	}
</script>

<script lang="ts">
	import { useRatingContext } from '../root/context.js';
	import type { RatingItemProps } from '../types.js';

	/**
	 * Rating.Item — one item of the scale, for example one star.
	 *
	 * In a radio group the item is a radio, and it is the tab stop of its value. In a slider, at
	 * a precision below 1, the item is decoration: the root holds the role and the focus. The
	 * item shows how full it is in `--rating-item-fill`, from 0 to 1, thus a half star needs no
	 * second element. During a drag the item shows how near the pointer is in
	 * `--rating-item-proximity`, from 0 to 1, for a dock-style magnification.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it.
	let { element = $bindable(), ...props }: RatingItemProps = $props();

	const ctx = useRatingContext('Rating.Item');

	// The props object itself, not the rest proxy (see `Button.Root`).
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;

	const elementRef = () => part.element;
	let registration = ctx.registerItem({
		index: own.index as number | undefined,
		elementRef
	});
	// The item leaves the rating with its element, and comes back if a new snippet brings it back.
	let registered = true;
	const part = new ItemPart(own, ctx, registration.index, (node) => {
		if (node && !registered) {
			registration = ctx.registerItem({ index: registration.index, elementRef });
			registered = true;
		} else if (!node && registered) {
			registration.unregister();
			registered = false;
		}
		writeBindable(own, 'element', node);
	});

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = BROWSER ? clientItem : serverItem;
</script>

<!-- The item is a radio in a radio group, and the checker cannot read a role that the context
decides. In a slider the context gives no tabindex at all. -->
{#snippet clientItem(part: ItemPart)}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<span
		data-rating-item="true"
		onpointerdown={handleItemEvent}
		onpointermove={handleItemEvent}
		onkeydown={handleItemEvent}
		onfocusin={handleItemEvent}
		onfocusout={handleItemEvent}>{@render clientContent(part)}</span
	>
{/snippet}

{#snippet serverItem(part: ItemPart)}
	<span {...serverAttributes(part)}
		>{@render (serverContent as unknown as Snippet<[ItemPart]>)(part)}</span
	>
{/snippet}

{@render render(part)}
