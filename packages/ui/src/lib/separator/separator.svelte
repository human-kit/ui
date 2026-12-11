<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { BROWSER } from 'esm-env';
	import { writeBindable } from '../primitives/bindable.js';
	import { followFocusVisible } from '../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../primitives/input-modality.js';
	import {
		serverRest,
		stopRest,
		syncRest,
		type RestOwner
	} from '../primitives/rest-props.svelte.js';
	import type { SeparatorOrientation } from './types.js';

	type Attributes = Record<string, string | number | boolean | undefined>;

	// What the client template renders as is: a plain horizontal separator.
	const TEMPLATE: Attributes = {
		role: 'separator',
		'data-separator-root': 'true',
		'data-orientation': 'horizontal'
	};

	// The props that the separator renders or handles itself, and the attributes that it renders
	// over a prop of the same name, as its spread did; the others go to the element as they are.
	// The names of Svelte too: the separator reads the props object itself.
	const OWN_PROPS = new Set<string | symbol>([
		'$$slots',
		'$$events',
		'$$legacy',
		'element',
		'orientation',
		'decorative',
		'value',
		'min',
		'max',
		'step',
		'largeStep',
		'onValueChange',
		'disabled',
		'style',
		'onkeydown',
		'onpointerdown',
		'tabindex',
		'aria-orientation',
		'aria-valuenow',
		'aria-valuemin',
		'aria-valuemax',
		'aria-disabled',
		'data-decorative',
		'data-movable',
		'data-disabled',
		'data-dragging',
		'data-focused',
		'data-focus-visible',
		...Object.keys(TEMPLATE),
		'class'
	]);

	type SeparatorOwnProps = Record<string | symbol, unknown> & {
		orientation?: SeparatorOrientation;
		decorative?: boolean;
		value?: number;
		min?: number;
		max?: number;
		step?: number;
		largeStep?: number;
		onValueChange?: (value: number) => void;
		disabled?: boolean;
		class?: string;
		style?: string;
		'aria-controls'?: string;
		onkeydown?: (event: KeyboardEvent) => void;
		onpointerdown?: (event: PointerEvent) => void;
	};

	// The state of a separator, on its element: the shared handler finds it there.
	const STATE = Symbol('separator state');

	/**
	 * A separator: a plain line, or a window splitter with a `value`. A plain line is one element
	 * whose attributes follow the props from one effect, with no listener and no signal: a page
	 * renders them by the hundred. The splitter is the same element: its handlers are delegated,
	 * and its state while the user works it is in attributes it sets itself.
	 */
	class SeparatorState implements RestOwner {
		rest: RestOwner['rest'] = null;
		element: HTMLElement | null = null;
		readonly props: SeparatorOwnProps;
		// What the element shows: the template first.
		#applied = TEMPLATE;
		#style: string | undefined;
		// A value written while nothing binds `value`, as Svelte keeps an assigned prop: it holds
		// until the parent gives a different one.
		#local: { value: number; from: unknown } | null = null;
		// The value before a fold with `Enter`, thus the next `Enter` unfolds to the same place.
		valueBeforeFold: number | null = null;
		stopFocusVisible: (() => void) | null = null;

		constructor(props: SeparatorOwnProps) {
			this.props = props;
		}

		connect(element: HTMLElement | null) {
			if (element) (element as HTMLElement & { [STATE]?: SeparatorState })[STATE] = this;
			// Gone for good: the listeners and attachments of the props go too.
			else if (this.rest) stopRest(this);
			this.element = element;
			writeBindable(this.props, 'element', element);
		}

		get value(): number | undefined {
			const value = this.props.value;
			const local = this.#local;
			return local && local.from === value ? local.value : value;
		}

		get min() {
			return this.props.min ?? 0;
		}

		get max() {
			return this.props.max ?? 100;
		}

		clamp(next: number) {
			return Math.min(this.max, Math.max(this.min, next));
		}

		/** The value in the range, or `undefined` for a plain separator. */
		get clamped() {
			const value = this.value;
			return value === undefined ? undefined : this.clamp(value);
		}

		setValue(next: number) {
			const bounded = this.clamp(next);
			const props = this.props;
			if (bounded === this.value) return;
			if (!writeBindable(props, 'value', bounded)) {
				this.#local = { value: bounded, from: props.value };
				// Nothing tracks the local value: the attributes follow it here.
				this.sync();
			}
			props.onValueChange?.(bounded);
		}

		/** The inline style: the one of the props, after the `touch-action` of a splitter. */
		get style() {
			const style = this.props.style;
			// The browser must not turn the drag into a scroll before the splitter claims it.
			if (this.value !== undefined) return `touch-action: none;${style ? ` ${style}` : ''}`;
			return style || undefined;
		}

		get attributes(): Attributes {
			const props = this.props;
			const clamped = this.clamped;
			const movable = clamped !== undefined;
			const decorative = !!props.decorative;
			const hasRole = movable || !decorative;
			const orientation = props.orientation ?? 'horizontal';
			const disabled = movable && !!props.disabled;
			return {
				role: hasRole ? 'separator' : 'none',
				'aria-orientation': hasRole && orientation === 'vertical' ? 'vertical' : undefined,
				'aria-valuenow': clamped,
				'aria-valuemin': movable ? this.min : undefined,
				'aria-valuemax': movable ? this.max : undefined,
				'aria-disabled': disabled ? 'true' : undefined,
				tabindex: movable ? 0 : undefined,
				// As Svelte renders a `class`: no attribute on the client for an empty class, and an
				// empty one on the server.
				class: props.class || (BROWSER ? undefined : ''),
				// The client sets the style itself (see `sync`).
				style: BROWSER ? undefined : this.style,
				'data-separator-root': 'true',
				'data-orientation': orientation,
				'data-decorative': (decorative && !movable) || undefined,
				'data-movable': movable || undefined,
				'data-disabled': disabled || undefined
			};
		}

		/**
		 * Applies the attributes that changed and the other props. Called from one effect, which
		 * then tracks the props that they read.
		 */
		sync() {
			const element = this.element;
			if (!element) return;
			const next = this.attributes;
			const applied = this.#applied;
			for (const name in next) {
				const value = next[name];
				if (applied[name] === value) continue;
				if (value == null) element.removeAttribute(name);
				else element.setAttribute(name, String(value));
			}
			this.#applied = next;
			// Through `cssText`, as Svelte sets a style: the browser writes the attribute back in its
			// own form (`color: red;` for `color: red`).
			const style = this.style;
			if (style !== this.#style) {
				this.#style = style;
				if (style == null) element.removeAttribute('style');
				else element.style.cssText = style;
			}
			syncRest(this, element, this.props, OWN_PROPS);
		}

		flag(name: string, on: boolean) {
			const element = this.element;
			if (on) element?.setAttribute(name, 'true');
			else element?.removeAttribute(name);
		}
	}

	/**
	 * The only child of the client element: the effect that hands the element over, and the one
	 * inside it that applies the attributes, which runs again alone when a prop changes. Typed as
	 * a snippet, so that `{@render}` takes it.
	 */
	const clientSync = ((anchor: Node, getPart: () => SeparatorState) => {
		const part = getPart();
		const element = anchor.parentNode as HTMLElement;
		$effect.pre(() => {
			untrack(() => part.connect(element));
			$effect.pre(() => part.sync());
			return () => part.connect(null);
		});
	}) as unknown as Snippet<[SeparatorState]>;

	// The server renders the same attributes with a spread, and nothing in the element.
	const serverSync = (() => {}) as unknown as Snippet<[SeparatorState]>;

	function serverAttributes(part: SeparatorState) {
		return { ...serverRest(part.props, OWN_PROPS), ...part.attributes };
	}

	function isRtl(element: Element) {
		return getComputedStyle(element).direction === 'rtl';
	}

	/**
	 * The value units of one pixel of pointer travel along the axis. The controlled pane is the
	 * true scale: its size matches the value, so the line follows the pointer one to one and
	 * `min`/`max` only clamp. Spreading the parent over `[min, max]` instead lags the pointer
	 * whenever the range is narrower than the parent. Without a pane to measure, fall back to that.
	 */
	function valuePerPixel(
		part: SeparatorState,
		parent: HTMLElement,
		vertical: boolean,
		startValue: number
	) {
		const controls = part.props['aria-controls'];
		const pane = controls ? document.getElementById(controls) : null;
		if (pane && startValue > 0) {
			const paneRect = pane.getBoundingClientRect();
			const paneSize = vertical ? paneRect.width : paneRect.height;
			if (paneSize > 0) return startValue / paneSize;
		}
		const rect = parent.getBoundingClientRect();
		const size = vertical ? rect.width : rect.height;
		return size > 0 ? (part.max - part.min) / size : null;
	}

	function startDrag(part: SeparatorState, node: HTMLElement, event: PointerEvent, from: number) {
		const parent = node.parentElement;
		if (!parent) return;
		event.preventDefault();
		node.focus();
		const vertical = part.props.orientation === 'vertical';
		const sign = vertical && isRtl(node) ? -1 : 1;
		const perPixel = valuePerPixel(part, parent, vertical, from);
		if (perPixel === null) return;
		const start = vertical ? event.clientX : event.clientY;
		const pointerId = event.pointerId;
		// The capture keeps the events on the splitter when the pointer runs ahead of it. The
		// window listeners work without it, thus a pointer the browser does not know is no error.
		try {
			node.setPointerCapture(pointerId);
		} catch {
			// See above.
		}
		part.flag('data-dragging', true);

		const handleMove = (moveEvent: PointerEvent) => {
			if (moveEvent.pointerId !== pointerId) return;
			const position = vertical ? moveEvent.clientX : moveEvent.clientY;
			part.setValue(from + (position - start) * sign * perPixel);
		};
		const handleUp = (upEvent: PointerEvent) => {
			if (upEvent.pointerId !== pointerId) return;
			part.flag('data-dragging', false);
			if (node.hasPointerCapture(pointerId)) node.releasePointerCapture(pointerId);
			window.removeEventListener('pointermove', handleMove);
			window.removeEventListener('pointerup', handleUp);
			window.removeEventListener('pointercancel', handleUp);
		};
		window.addEventListener('pointermove', handleMove);
		window.addEventListener('pointerup', handleUp);
		window.addEventListener('pointercancel', handleUp);
	}

	function handleKey(part: SeparatorState, node: HTMLElement, event: KeyboardEvent, from: number) {
		// A vertical line splits left from right: the horizontal arrows move it. A horizontal
		// line splits top from bottom: the vertical arrows move it.
		const props = part.props;
		const vertical = props.orientation === 'vertical';
		// On a right-to-left page the pane before a vertical line is on the right: the arrows flip.
		const sign = vertical && isRtl(node) ? -1 : 1;
		const amount = (event.shiftKey ? (props.largeStep ?? 10) : (props.step ?? 1)) * sign;
		const key = event.key;
		const min = part.min;
		let next: number;
		if (key === (vertical ? 'ArrowRight' : 'ArrowDown')) next = from + amount;
		else if (key === (vertical ? 'ArrowLeft' : 'ArrowUp')) next = from - amount;
		else if (key === 'Home') next = min;
		else if (key === 'End') next = part.max;
		else if (key === 'Enter') {
			if (from > min) {
				part.valueBeforeFold = from;
				next = min;
			} else {
				next = part.valueBeforeFold ?? part.max;
				part.valueBeforeFold = null;
			}
		} else return;
		event.preventDefault();
		part.setValue(next);
	}

	/**
	 * The handler of every event of every separator, delegated by Svelte: a plain line pays no
	 * listener. `focusin` and `focusout` stand for `focus` and `blur`, which Svelte cannot
	 * delegate; a prop `onfocus` or `onblur` still runs first, as the browser fires `focus`
	 * before `focusin`.
	 */
	function handleEvent(this: HTMLElement, event: Event) {
		// eslint-disable-next-line @typescript-eslint/no-this-alias -- the element the handler runs for
		const node: HTMLElement = this;
		const part = (node as HTMLElement & { [STATE]?: SeparatorState })[STATE];
		if (!part) return;
		const props = part.props;
		const type = event.type;
		if (type === 'keydown' || type === 'pointerdown') {
			(type === 'keydown' ? props.onkeydown : props.onpointerdown)?.(event as never);
			if (type === 'pointerdown') {
				trackInteractionModality(event, node);
				part.flag('data-focus-visible', false);
			}
			const from = part.clamped;
			if (event.defaultPrevented || from === undefined || props.disabled) return;
			if (type === 'keydown') handleKey(part, node, event as KeyboardEvent, from);
			else if ((event as PointerEvent).button === 0)
				startDrag(part, node, event as PointerEvent, from);
		} else if (event.target === node) {
			const focused = type === 'focusin';
			part.stopFocusVisible?.();
			part.stopFocusVisible = null;
			part.flag('data-focused', focused);
			part.flag('data-focus-visible', focused && shouldShowFocusVisible(node));
			// The focus ring must appear when a pointer press is followed by a key press, and the
			// modality alone changes there: no focus event fires to re-read it.
			if (focused)
				part.stopFocusVisible = followFocusVisible(node, (visible) =>
					part.flag('data-focus-visible', visible)
				);
		}
	}
</script>

<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';

	type SeparatorProps = Omit<
		HTMLAttributes<HTMLDivElement>,
		| 'children'
		| 'class'
		| 'role'
		| 'aria-orientation'
		| 'aria-valuenow'
		| 'aria-valuemin'
		| 'aria-valuemax'
		| 'aria-disabled'
	> & {
		/**
		 * The direction of the line. A horizontal separator sits between two blocks, one above the
		 * other. A vertical one sits between two items side by side, such as in a toolbar.
		 */
		orientation?: SeparatorOrientation;
		/**
		 * Makes the separator a visual line only. A screen reader then skips it. Use it for a line
		 * that repeats a break the content already makes, such as a border between two sections
		 * with headings. Without it, the separator is a `role="separator"` element, which a screen
		 * reader reads as a break between two groups of content. A separator with a `value` keeps
		 * its role.
		 */
		decorative?: boolean;
		/**
		 * Makes the separator a window splitter the user moves: the size of the pane before it, as a
		 * number between `min` and `max`. Use `bind:value` and give the pane its size from it. The
		 * splitter is a tab stop. The arrow keys move it, `Home` and `End` send it to the ends, and
		 * `Enter` folds the pane and unfolds it. The pointer drags it. Point `aria-controls` at the
		 * pane, and the line stays under the pointer.
		 */
		value?: number;
		/** The value with the pane folded. */
		min?: number;
		/** The value with the pane at its largest. */
		max?: number;
		/** The move of one arrow key. */
		step?: number;
		/** The move of one arrow key with `Shift`. */
		largeStep?: number;
		/** Called with the value after each move. */
		onValueChange?: (value: number) => void;
		/**
		 * The id of the pane the splitter sizes. A drag measures this pane to keep the line under
		 * the pointer. Without it, a drag spreads the parent over the range.
		 */
		'aria-controls'?: string;
		/** Holds the splitter still. It stays a tab stop, and it says it is disabled. */
		disabled?: boolean;
		/** The CSS class names of the element. */
		class?: string;
		/** The separator element. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
	};

	/**
	 * Separator — a line between two groups of content.
	 *
	 * It is a `role="separator"` element, which a screen reader reads as a break, with
	 * `aria-orientation` for a vertical line: a separator is horizontal unless it says otherwise.
	 * `decorative` takes the role away for a line that repeats a break the content already makes.
	 * It has no size of its own: give it a border or a background, and a width or a height.
	 *
	 * With a `value`, it is a window splitter: a focusable separator with `aria-valuenow` that
	 * the arrow keys and the pointer move. The value is a number in `[min, max]`, and the pane
	 * before the splitter takes its size from it.
	 */
	// `element` and `value` are named only to declare them bindable: `writeBindable` writes the
	// bindings, and Svelte makes no prop signal for them.
	let { element = $bindable(), value = $bindable(), ...props }: SeparatorProps = $props();

	// The props object itself, not the rest proxy (see `Button.Root`). The server makes a copy
	// without the props named above, and `value` goes back in; a client build drops that.
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as SeparatorOwnProps;
	const part = new SeparatorState(BROWSER ? own : { ...own, value });

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = BROWSER ? clientSeparator : serverSeparator;
</script>

<!-- A window splitter is a separator with a tab stop, as the pattern says: the arrow keys move
     it, thus it must take the focus. -->
{#snippet clientSeparator(part: SeparatorState)}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		role="separator"
		data-separator-root="true"
		data-orientation="horizontal"
		onkeydown={handleEvent}
		onpointerdown={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}
	>
		{@render clientSync(part)}
	</div>
{/snippet}

{#snippet serverSeparator(part: SeparatorState)}
	<div {...serverAttributes(part)}>{@render serverSync(part)}</div>
{/snippet}

{@render render(part)}
