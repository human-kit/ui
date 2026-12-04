<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import {
		serverRest,
		stopRest,
		syncRest,
		type RestOwner
	} from '../../primitives/rest-props.svelte.js';
	import type {
		ToggleGroupContext,
		ToggleGroupValue
	} from '../../toggle-group/root/context.svelte.js';

	export type ToggleRenderState = {
		selected: boolean;
		pressed: boolean;
		hovered: boolean;
		focused: boolean;
		focusVisible: boolean;
		disabled: boolean;
	};

	// Interaction flags in one signal: a signal per flag per toggle is memory and mount time that
	// buys nothing until the user interacts. The upper bits are only in the computed `view`.
	const HOVERED = 1;
	const PRESSED = 2;
	const FOCUSED = 4;
	const FOCUS_VISIBLE = 8;
	const SELECTED = 16;
	const DISABLED = 32;
	const TABBABLE = 64;

	// The props that the toggle renders or handles itself; the others go to the element as they
	// are (see `syncRest`).
	const OWN_PROPS = new Set<string | symbol>([
		'children',
		'value',
		'defaultSelected',
		'onChange',
		'disabled',
		'id',
		'type',
		'tabindex',
		'aria-pressed',
		'data-toggle-root',
		'data-selected',
		'data-unselected',
		'data-pressed',
		'data-disabled',
		'data-hovered',
		'data-focused',
		'data-focus-visible',
		'data-grouped',
		'onclick',
		'onkeydown',
		'onkeyup',
		'onpointerdown',
		'onpointerup',
		'onmousedown',
		'onmouseup'
	]);

	// The attributes that follow `view`, by bit: [bit, name, shown when the bit is set].
	const STATE_ATTRIBUTES: [number, string, boolean][] = [
		[SELECTED, 'data-selected', true],
		[SELECTED, 'data-unselected', false],
		[PRESSED, 'data-pressed', true],
		[DISABLED, 'data-disabled', true],
		[HOVERED, 'data-hovered', true],
		[FOCUSED, 'data-focused', true],
		[FOCUS_VISIBLE, 'data-focus-visible', true]
	];

	function keyOf(event: KeyboardEvent): 'Enter' | 'Space' | null {
		if (event.key === 'Enter') return 'Enter';
		if (event.key === ' ' || event.key === 'Spacebar') return 'Space';
		return null;
	}

	function entersOrLeaves(event: PointerEvent, element: HTMLElement): boolean {
		const related = event.relatedTarget as Node | null;
		return !related || !element.contains(related);
	}

	type ToggleProps = Record<string | symbol, unknown> & {
		children?: unknown;
		id?: string;
		value?: ToggleGroupValue;
		defaultSelected?: boolean;
		onChange?: (selected: boolean) => void;
		disabled?: boolean;
		tabindex?: number | null;
		onclick?: (event: MouseEvent) => void;
		onkeydown?: (event: KeyboardEvent) => void;
		onkeyup?: (event: KeyboardEvent) => void;
		onpointerdown?: (event: PointerEvent) => void;
		onpointerup?: (event: PointerEvent) => void;
		onmousedown?: (event: MouseEvent) => void;
		onmouseup?: (event: MouseEvent) => void;
	};

	// The state of a toggle, on its element: the one handler of every toggle finds it there.
	const STATE = Symbol('toggle state');

	/** The handler of every event of every toggle, shared rather than a function per toggle. */
	function handleToggleEvent(this: Element, event: Event) {
		(this as Element & { [STATE]?: ToggleState })[STATE]?.handle(event);
	}

	/**
	 * Everything a toggle holds, in one object whose methods and getters live on the prototype:
	 * the interaction flags, the attributes it applied, and the render state that the `children`
	 * snippet gets (this object itself).
	 */
	class ToggleState implements ToggleRenderState, ContentHost, RestOwner {
		rest: RestOwner['rest'] = null;
		element: HTMLButtonElement | null = null;
		readonly props: ToggleProps;
		readonly group: ToggleGroupContext | undefined;
		/** The hover, press and focus bits. */
		flags = $state(0);
		// The selected state of a standalone toggle that nobody controls yet.
		#current = $state(false);
		// Set the first time `selected` has a value, after which the toggle follows it.
		#synced: boolean;
		readonly generatedId: string;
		// The `selected` prop: read it with no argument, write it with one.
		readonly #selected: (next?: boolean) => boolean | undefined;
		readonly #bind: (element: HTMLButtonElement | null) => void;
		// Not reactive: nothing renders the key, only the handlers compare it.
		#pressedKey: 'Enter' | 'Space' | null = null;
		#stopFocusVisible: (() => void) | null = null;
		// What the element shows, to touch only what changed. -1: nothing applied yet.
		#view = -1;
		#id: string | undefined;
		#value: string | undefined;
		#tabindex: string | undefined;

		constructor(
			props: ToggleProps,
			group: ToggleGroupContext | undefined,
			generatedId: string,
			selected: (next?: boolean) => boolean | undefined,
			bind: (element: HTMLButtonElement | null) => void
		) {
			this.props = props;
			this.group = group;
			this.generatedId = generatedId;
			this.#selected = selected;
			this.#bind = bind;
			const initial = untrack(() => selected());
			this.#synced = initial !== undefined;
			this.#current = Boolean(initial ?? untrack(() => props.defaultSelected));
		}

		get content() {
			return this.props.children as ContentHost['content'];
		}

		connect(element: Element | null) {
			if (element) (element as Element & { [STATE]?: ToggleState })[STATE] = this;
			this.element = element as HTMLButtonElement | null;
			this.#bind(this.element);
			// The group reads its DOM order from the elements.
			if (element && this.group) untrack(() => this.register());
			// Gone for good, unless the same effect renders a new snippet right away.
			if (!element && this.rest) queueMicrotask(() => this.element || stopRest(this));
		}

		/** Registers the toggle with its group, with its current value, state and element. */
		register() {
			const value = this.props.value;
			if (value === undefined) {
				throw new Error('Toggle.Root must provide a `value` when used inside `ToggleGroup.Root`.');
			}
			this.group!.registerToggle(value, {
				isDisabled: Boolean(this.props.disabled),
				element: this.element,
				owner: this
			});
		}

		#inGroup(): boolean {
			return this.group !== undefined && this.props.value !== undefined;
		}

		#standaloneSelected(): boolean {
			const selected = this.#selected();
			if (selected !== undefined) {
				this.#synced = true;
				return Boolean(selected);
			}
			// A controlled toggle whose `selected` goes back to `undefined` reads as unselected.
			return this.#synced ? false : this.#current;
		}

		/** Everything the element shows, in one number. */
		get view(): number {
			const group = this.group;
			const value = this.props.value;
			const flags = this.flags;
			if (group && value !== undefined) {
				return (
					(group.isSelected(value) ? SELECTED : 0) |
					(group.isToggleDisabled(value) ? DISABLED : 0) |
					(group.isFocused(value) ? FOCUSED : 0) |
					(group.isFocusVisible(value) ? FOCUS_VISIBLE : 0) |
					(group.getTabIndex(value) === 0 ? TABBABLE : 0) |
					(flags & (HOVERED | PRESSED))
				);
			}
			return (
				(this.#standaloneSelected() ? SELECTED : 0) |
				// A disabled toggle shows no interaction state.
				(this.props.disabled ? DISABLED : flags & (HOVERED | PRESSED | FOCUSED | FOCUS_VISIBLE))
			);
		}

		get selected() {
			return (this.view & SELECTED) !== 0;
		}
		get pressed() {
			const view = this.view;
			return (view & PRESSED) !== 0 && (view & DISABLED) === 0;
		}
		get hovered() {
			const view = this.view;
			return (view & HOVERED) !== 0 && (view & DISABLED) === 0;
		}
		get focused() {
			return (this.view & FOCUSED) !== 0;
		}
		get focusVisible() {
			return (this.view & FOCUS_VISIBLE) !== 0;
		}
		get disabled() {
			return (this.view & DISABLED) !== 0;
		}

		tabIndexFor(view: number): number | null | undefined {
			return this.#inGroup() ? (view & TABBABLE ? 0 : -1) : this.props.tabindex;
		}

		/**
		 * Applies the attributes of the toggle, and returns its `disabled` property. Read from the
		 * template, which sets that property: the template effect then tracks everything that the
		 * attributes read.
		 */
		get sync(): boolean {
			const props = this.props;
			let view = this.view;
			// A disabled toggle shows no press or hover.
			if (view & DISABLED) view &= ~(PRESSED | HOVERED);
			const element = this.element;
			if (element) {
				const id = props.id ?? this.generatedId;
				if (id !== this.#id) element.setAttribute('id', (this.#id = id));
				const value = props.value === undefined ? undefined : `${props.value}`;
				if (value !== this.#value) {
					if (value === undefined) element.removeAttribute('value');
					else element.setAttribute('value', value);
					this.#value = value;
				}
				const tabIndex = this.tabIndexFor(view);
				const tabindex = tabIndex == null ? undefined : `${tabIndex}`;
				if (tabindex !== this.#tabindex) {
					if (tabindex === undefined) element.removeAttribute('tabindex');
					else element.setAttribute('tabindex', tabindex);
					this.#tabindex = tabindex;
				}
				const first = this.#view === -1;
				const changed = first ? -1 : view ^ this.#view;
				if (changed & SELECTED) {
					element.setAttribute('aria-pressed', view & SELECTED ? 'true' : 'false');
				}
				for (const [bit, name, whenSet] of STATE_ATTRIBUTES) {
					if (!(changed & bit)) continue;
					if (((view & bit) !== 0) === whenSet) element.setAttribute(name, 'true');
					else if (!first) element.removeAttribute(name);
				}
				if (first && this.group) element.setAttribute('data-grouped', 'true');
				this.#view = view;
				syncRest(this, element, props, OWN_PROPS);
			}
			return (view & DISABLED) !== 0;
		}

		#setFlag(flag: number, on: boolean) {
			const next = on ? this.flags | flag : this.flags & ~flag;
			if (next !== this.flags) this.flags = next;
		}

		#clearInteractionState() {
			this.#setFlag(HOVERED | PRESSED, false);
			this.#pressedKey = null;
		}

		#setFocusVisible(visible: boolean) {
			if (this.#inGroup()) this.group!.setFocusVisible(visible);
			else this.#setFlag(FOCUS_VISIBLE, visible);
		}

		#setSelected(nextSelected: boolean) {
			if (this.view & DISABLED) return;
			const props = this.props;
			const group = this.group;
			if (group) {
				if (props.value === undefined) return;
				const nextGroupedSelected = group.toggleValue(props.value);
				if (nextGroupedSelected !== null) props.onChange?.(nextGroupedSelected);
				return;
			}
			if (!this.#synced) this.#current = nextSelected;
			this.#selected(nextSelected);
			props.onChange?.(nextSelected);
		}

		/**
		 * One handler for every event of the toggle. The handler of the consumer runs first, and a
		 * `preventDefault()` in it stops the toggle's own.
		 */
		handle(event: Event) {
			const button = event.currentTarget as HTMLButtonElement;
			const props = this.props;
			const group = this.group;
			const isDisabled = (this.view & DISABLED) !== 0;
			switch (event.type) {
				case 'click': {
					props.onclick?.(event as MouseEvent);
					if (event.defaultPrevented) return;
					if ((event as MouseEvent).detail > 0) trackInteractionModality(event, button);
					if (isDisabled) {
						event.preventDefault();
						this.#clearInteractionState();
						return;
					}
					this.#setSelected((this.view & SELECTED) === 0);
					return;
				}
				case 'keydown':
				case 'keyup': {
					const keyboard = event as KeyboardEvent;
					if (event.type === 'keydown') props.onkeydown?.(keyboard);
					else props.onkeyup?.(keyboard);
					if (event.defaultPrevented) return;
					const key = keyOf(keyboard);
					if (!key) return;
					trackInteractionModality(event, button);
					this.#setFocusVisible((this.flags & FOCUSED) !== 0 || shouldShowFocusVisible(button));
					if (isDisabled) {
						event.preventDefault();
						this.#clearInteractionState();
						return;
					}
					if (event.type === 'keydown') {
						if (keyboard.repeat && this.flags & PRESSED && this.#pressedKey === key) return;
						this.#setFlag(PRESSED, true);
						this.#pressedKey = key;
					} else if (this.#pressedKey === key) {
						this.#setFlag(PRESSED, false);
						this.#pressedKey = null;
					}
					return;
				}
				case 'pointerdown':
				case 'mousedown': {
					const pointer = event as PointerEvent;
					if (event.type === 'pointerdown') props.onpointerdown?.(pointer);
					else props.onmousedown?.(pointer);
					if (event.defaultPrevented) return;
					trackInteractionModality(event, button);
					this.#setFocusVisible(false);
					if (isDisabled) {
						event.preventDefault();
						this.#clearInteractionState();
						return;
					}
					if (pointer.button !== 0) return;
					this.#setFlag(PRESSED, true);
					this.#pressedKey = null;
					if (event.type === 'pointerdown') {
						// A cancelled pointer (a scroll that takes over a touch) ends the press. Listened
						// for the press only, rather than on every toggle for the life of the page.
						button.addEventListener('pointercancel', handleToggleEvent, { once: true });
					}
					return;
				}
				case 'pointerup':
				case 'mouseup': {
					const pointer = event as PointerEvent;
					if (event.type === 'pointerup') props.onpointerup?.(pointer);
					else props.onmouseup?.(pointer);
					if (event.defaultPrevented) return;
					if (pointer.button === 0 && this.#pressedKey === null) this.#setFlag(PRESSED, false);
					return;
				}
				case 'pointercancel':
					this.#setFlag(PRESSED, false);
					this.#pressedKey = null;
					return;
				case 'pointerover': {
					const pointer = event as PointerEvent;
					if (!entersOrLeaves(pointer, button)) return;
					if (isDisabled) {
						this.#setFlag(HOVERED, false);
						return;
					}
					this.#setFlag(HOVERED, true);
					if ((pointer.buttons & 1) === 1 && this.#pressedKey === null) {
						this.#setFlag(PRESSED, true);
					}
					return;
				}
				case 'pointerout': {
					if (!entersOrLeaves(event as PointerEvent, button)) return;
					this.#setFlag(HOVERED, false);
					if (this.#pressedKey === null) this.#setFlag(PRESSED, false);
					return;
				}
				case 'focusin': {
					if (event.target !== button) return;
					this.#setFlag(FOCUSED, true);
					if (this.#inGroup()) {
						group!.setFocusedValue(props.value!);
						group!.setFocusVisible(shouldShowFocusVisible(button));
					} else {
						this.#setFlag(FOCUS_VISIBLE, shouldShowFocusVisible(button));
					}
					// The focus ring must appear when a pointer press is followed by a key press, and
					// the modality alone changes there — no focus event fires to re-read it.
					this.#stopFocusVisible?.();
					this.#stopFocusVisible = followFocusVisible(button, (visible) =>
						this.#setFocusVisible(visible)
					);
					return;
				}
				case 'focusout': {
					if (event.target !== button) return;
					this.#stopFocusVisible?.();
					this.#stopFocusVisible = null;
					this.#setFlag(FOCUSED | FOCUS_VISIBLE, false);
					if (this.#inGroup() && group!.isFocused(props.value!)) {
						group!.setFocusedValue(null);
						group!.setFocusVisible(false);
					}
					this.#clearInteractionState();
					return;
				}
			}
		}
	}

	/**
	 * The attributes that the server renders: the same that `sync` applies on the client. A
	 * function rather than a getter, so that a client build drops it with the server snippet.
	 */
	function serverAttributes(toggle: ToggleState): Record<string, unknown> {
		const props = toggle.props;
		const view = toggle.view;
		const tabIndex = toggle.tabIndexFor(view);
		const shown = (bit: number) => ((view & DISABLED) === 0 && (view & bit) !== 0) || undefined;
		return {
			...serverRest(props, OWN_PROPS),
			id: props.id ?? toggle.generatedId,
			type: 'button',
			value: props.value,
			disabled: (view & DISABLED) !== 0,
			'aria-pressed': view & SELECTED ? 'true' : 'false',
			'data-toggle-root': 'true',
			'data-selected': (view & SELECTED) !== 0 || undefined,
			'data-unselected': (view & SELECTED) === 0 || undefined,
			'data-pressed': shown(PRESSED),
			'data-disabled': (view & DISABLED) !== 0 || undefined,
			'data-hovered': shown(HOVERED),
			'data-focused': (view & FOCUSED) !== 0 || undefined,
			'data-focus-visible': (view & FOCUS_VISIBLE) !== 0 || undefined,
			'data-grouped': toggle.group ? true : undefined,
			tabindex: tabIndex ?? undefined
		};
	}
</script>

<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { onDestroy } from 'svelte';
	import { BROWSER } from 'esm-env';
	import { getToggleGroupContext } from '../../toggle-group/root/context.svelte.js';

	type ToggleRootProps = Omit<
		HTMLButtonAttributes,
		'children' | 'class' | 'disabled' | 'aria-pressed' | 'type' | 'value'
	> & {
		/**
		 * The stable identifier, which the component puts on the button. In a `ToggleGroup.Root`, the
		 * selection needs it. It does not show the selected state.
		 */
		value?: ToggleGroupValue;
		/**
		 * The selected state at the start, for when the component controls the state. In a
		 * `ToggleGroup`, the component ignores it.
		 * @default false
		 */
		defaultSelected?: boolean;
		/**
		 * The selected state. You can bind it. When your own code controls the state, `undefined`
		 * becomes `false`. In a `ToggleGroup`, the component ignores it.
		 */
		selected?: boolean;
		/** The component calls it when the user changes the selected state. */
		onChange?: (selected: boolean) => void;
		/**
		 * Stops the interaction with the toggle and removes it from the focus order.
		 * @default false
		 */
		disabled?: boolean;
		/**
		 * The content of the button. As a snippet, it can receive the current render state, for
		 * example `selected`.
		 */
		children?: Snippet<[ToggleRenderState]> | Snippet;
		class?: string;
		/** A bindable reference to the button element. */
		element?: HTMLButtonElement | null;
	};

	const generatedId = $props.id();

	// Only the bindable props are named: the toggle reads every other prop from `props`.
	let {
		selected = $bindable(),
		element = $bindable<HTMLButtonElement | null>(null),
		...props
	}: ToggleRootProps = $props();

	const toggleGroup = getToggleGroupContext();
	// `props` is the rest object of the props, the same object for the life of the toggle.
	// svelte-ignore state_referenced_locally
	const toggle = new ToggleState(
		props as ToggleProps,
		toggleGroup,
		generatedId,
		(next) => (next === undefined ? selected : (selected = next)),
		(node) => (element = node)
	);

	if (toggleGroup) {
		let registeredValue = untrack(() => props.value);
		untrack(() => toggle.register());

		// Registers again when the value or the disabled state changes (the element registers on
		// its own, when it connects): the group drops the focus of a toggle that turns disabled.
		$effect(() => {
			const value = props.value;
			void props.disabled;
			if (
				registeredValue !== undefined &&
				value !== undefined &&
				!Object.is(registeredValue, value)
			) {
				toggleGroup.unregisterToggle(registeredValue);
			}
			registeredValue = value;
			toggle.register();
		});

		onDestroy(() => {
			if (registeredValue !== undefined) toggleGroup.unregisterToggle(registeredValue);
		});
	}

	// The client renders the button without a spread (see `syncRest`); the server renders the
	// same attributes with one. `BROWSER` is a constant of the build, read here rather than
	// through another module so that a bundler can drop the server copy. Both snippets take the
	// state as their argument, so Svelte makes them once for every toggle, not once per toggle.
	const render = BROWSER ? clientToggle : serverToggle;
</script>

{#snippet clientToggle(toggle: ToggleState)}
	<button
		type="button"
		data-toggle-root="true"
		disabled={toggle.sync}
		onclick={handleToggleEvent}
		onkeydown={handleToggleEvent}
		onkeyup={handleToggleEvent}
		onpointerdown={handleToggleEvent}
		onpointerup={handleToggleEvent}
		onpointerover={handleToggleEvent}
		onpointerout={handleToggleEvent}
		onmousedown={handleToggleEvent}
		onmouseup={handleToggleEvent}
		onfocusin={handleToggleEvent}
		onfocusout={handleToggleEvent}>{@render hostContent(toggle)}</button
	>
{/snippet}

{#snippet serverToggle(toggle: ToggleState)}
	<button {...serverAttributes(toggle)}
		>{@render (toggle.content as Snippet<[ToggleRenderState]> | undefined)?.(toggle)}</button
	>
{/snippet}

{@render render(toggle)}
