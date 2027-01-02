<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { writeBindable } from '../../primitives/bindable.js';
	import { PlainPart, type Attributes } from '../../primitives/checkable.svelte.js';
	import { trackInteractionModality } from '../../primitives/input-modality.js';
	import { isRtl } from '../../internal/rtl.js';
	import { isShortcut } from '../../internal/shortcut.js';
	import type {
		ToggleGroupContext,
		ToggleGroupOrientation,
		ToggleGroupSelectionMode,
		ToggleGroupValue
	} from './context.svelte.js';

	// The props that the group renders or handles itself; the others go to the element as they
	// are (see `syncRest`). A prop named like an attribute the group renders does not replace it.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'$$slots',
		'$$events',
		'$$legacy',
		'children',
		'id',
		'class',
		'value',
		'defaultValue',
		'onChange',
		'selectionMode',
		'disabled',
		'orientation',
		'disallowEmptySelection',
		'element',
		'context',
		'onkeydown',
		'onmousedown',
		'role',
		'aria-label',
		'aria-labelledby',
		'data-toggle-group-root',
		'data-orientation',
		'data-disabled',
		'data-multiple'
	]);

	function toggleOf(event: Event) {
		const target = event.target;
		if (!(target instanceof Element)) return target;
		return target.closest('[data-toggle-root="true"]') ?? target;
	}

	// The toggle group of an element, for the handlers that every group shares.
	const GROUP = Symbol('toggle group');

	/** The element of the group: its attributes, its props, and the props it hands the group. */
	class GroupPart extends PlainPart {
		readonly id: string;
		readonly group: ToggleGroupContext;

		constructor(props: Record<string | symbol, unknown>, id: string, group: ToggleGroupContext) {
			super(props, OWN_PROPS);
			this.id = id;
			this.group = group;
		}

		connect(element: Element | null) {
			super.connect(element);
			if (element) (element as Element & { [GROUP]?: GroupPart })[GROUP] = this;
			writeBindable(this.props, 'element', element);
		}

		attributes(): Attributes {
			const props = this.props;
			const group = this.group;
			return {
				id: this.id,
				'aria-label': props['aria-label'],
				'aria-labelledby': props['aria-labelledby'],
				class: props.class || undefined,
				'data-orientation': group.orientation,
				'data-disabled': group.isDisabled,
				'data-multiple': group.selectionMode === 'multiple'
			};
		}

		sync() {
			// The setters do nothing when the value is the same. They run untracked: what they
			// read of the group's own state must not make the effect run again.
			const props = this.props;
			const selectionMode = (props.selectionMode ?? 'single') as ToggleGroupSelectionMode;
			const disabled = !!props.disabled;
			const orientation = (props.orientation ?? 'horizontal') as ToggleGroupOrientation;
			const disallowEmptySelection = !!props.disallowEmptySelection;
			const group = this.group;
			untrack(() => {
				group.setSelectionMode(selectionMode);
				group.setDisabled(disabled);
				group.setOrientation(orientation);
				group.setDisallowEmptySelection(disallowEmptySelection);
			});
			super.sync();
		}

		#move(value: ToggleGroupValue | null) {
			if (value === null) return;
			this.group.setFocusVisible(true);
			this.group.focusValue(value);
		}

		keydown(event: KeyboardEvent) {
			(this.props.onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event);
			if (event.defaultPrevented || isShortcut(event)) return;

			const group = this.group;
			const toggle = toggleOf(event);
			if (!group.isRegisteredElement(toggle)) return;

			trackInteractionModality(event, toggle as HTMLElement | null);

			if (group.isDisabled) return;

			const currentValue = group.focusedValue ?? group.getFirstEnabledValue();
			// In horizontal orientation the arrows are physical: under RTL the visual "next" toggle
			// is the previous one in DOM order (APG).
			const horizontal = group.orientation === 'horizontal';
			const rtl = horizontal && isRtl(event.currentTarget as Element);
			const key = event.key;
			let next: ToggleGroupValue | null;
			if (key === (horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown')) {
				next = group.getNextEnabledValue(currentValue, 1);
			} else if (key === (horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp')) {
				next = group.getNextEnabledValue(currentValue, -1);
			} else if (key === 'Home') {
				next = group.getFirstEnabledValue();
			} else if (key === 'End') {
				next = group.getLastEnabledValue();
			} else {
				return;
			}
			event.preventDefault();
			this.#move(next);
		}

		mousedown(event: MouseEvent) {
			trackInteractionModality(event, toggleOf(event) as HTMLElement | null);
			this.group.setFocusVisible(false);
			(this.props.onmousedown as ((event: MouseEvent) => void) | undefined)?.(event);
		}
	}

	function handleKeyDown(this: Element, event: KeyboardEvent) {
		(this as Element & { [GROUP]?: GroupPart })[GROUP]?.keydown(event);
	}

	function handleMouseDown(this: Element, event: MouseEvent) {
		(this as Element & { [GROUP]?: GroupPart })[GROUP]?.mousedown(event);
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import type { ToggleGroupRootProps } from '../types.js';
	import { createToggleGroupContext, setToggleGroupContext } from './context.svelte.js';

	const generatedId = $props.id();

	// The bindable props are named only to declare them bindable. The group never assigns them,
	// so Svelte makes no prop signal for them; the group writes the bindings itself (see
	// `writeBindable`).
	let {
		value = $bindable(),
		element = $bindable(),
		context = $bindable(),
		...rest
	}: ToggleGroupRootProps = $props();

	// The props object itself, not the rest proxy, as in `Toggle.Root`. The server gets a copy of
	// the props without the bindable ones: it puts them back, to render their values.
	// svelte-ignore state_referenced_locally
	const ownProps = (
		browser ? rest.valueOf() : { ...rest, value, element, context }
	) as ToggleGroupRootProps & Record<string | symbol, unknown>;

	const toggleGroup = setToggleGroupContext(
		createToggleGroupContext(
			untrack(() => ({
				// `value` seeds the initial selection whenever it is supplied, bound or not.
				initialValue: ownProps.value ?? ownProps.defaultValue,
				selectionMode: ownProps.selectionMode,
				isDisabled: ownProps.disabled,
				orientation: ownProps.orientation,
				disallowEmptySelection: ownProps.disallowEmptySelection,
				onValueChange: (nextValue) => {
					// With `bind:value` this reaches the parent; without a binding the group keeps
					// the selection until the parent passes another `value`.
					writeBindable(ownProps, 'value', nextValue);
					ownProps.onChange?.(nextValue);
				}
			}))
		)
	);

	writeBindable(ownProps, 'context', toggleGroup);

	// The live window is the time in which a toggle disappearing is a real change rather than the
	// group itself coming or going. `$effect.pre` because Svelte destroys an effect's children
	// before running that effect's own teardown, so an `onDestroy` here would fire *after* every
	// toggle had already unregistered: this one is created while the script runs, before the
	// children exist, so it is first in destroy order and its cleanup lands ahead of theirs. On
	// the server it never runs, which is right too — there the toggles unregister as the markup
	// closes and nobody is listening any more.
	$effect.pre(() => {
		toggleGroup.setLive(true);
		return () => toggleGroup.setLive(false);
	});
	// A normal effect runs after the toggles left and came.
	$effect(() => toggleGroup.settle());

	// A parent that supplies `value` drives the selection, bound or not, also when the value comes
	// later, for example with the data. When it is `undefined` at the start, a later `undefined` changes
	// nothing: a component between the two gives it when it forgets what the group wrote.
	// A derived stops a spread that changes and gives the same value.
	const given = $derived(ownProps.value);
	const startsGiven = untrack(() => given !== undefined);
	$effect(() => {
		// The copy reads each value: the group also follows an array that changes in place.
		const next = given && [...given];
		if (startsGiven || next) toggleGroup.setSelectedValues(next);
	});

	const part = new GroupPart(ownProps, untrack(() => ownProps.id) ?? generatedId, toggleGroup);

	// The client renders the group without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, read here so that a
	// bundler drops the server copy.
	const render = browser ? groupClient : groupServer;
</script>

{#snippet groupClient(part: GroupPart)}
	<!-- The group moves the focus between its toggles with the arrow keys (APG toolbar pattern). -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		role="group"
		data-toggle-group-root="true"
		onkeydown={handleKeyDown}
		onmousedown={handleMouseDown}
	>
		{@render syncedContent(part)}
	</div>
{/snippet}

{#snippet groupServer(part: GroupPart)}
	<div {...part.serverAttributes({ role: 'group', 'data-toggle-group-root': 'true' })}>
		{@render (part.props.children as Snippet | undefined)?.()}
	</div>
{/snippet}

{@render render(part)}
