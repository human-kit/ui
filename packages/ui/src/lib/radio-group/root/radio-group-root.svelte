<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { PlainPart, type Attributes } from '../../primitives/checkable.svelte.js';
	import { onFormReset } from '../../primitives/form-reset.js';
	import { isNativeDisabled } from '../../primitives/hidden-input.js';
	import { trackInteractionModality } from '../../primitives/input-modality.js';
	import { isRtl } from '../../internal/rtl.js';
	import { isShortcut } from '../../internal/shortcut.js';
	import type { RadioGroupContext, RadioGroupOrientation } from './context.svelte.js';

	// The props that the group renders or handles itself; the others go to the element as they
	// are (see `syncRest`). A prop named like an attribute the group renders does not replace it.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'$$slots',
		'$$events',
		'$$legacy',
		'children',
		'id',
		'value',
		'defaultValue',
		'onChange',
		'name',
		'form',
		'disabled',
		'readonly',
		'required',
		'orientation',
		'element',
		'context',
		'onkeydown',
		'onmousedown',
		'role',
		'aria-labelledby',
		'aria-orientation',
		'aria-required',
		'aria-disabled',
		'aria-readonly',
		'data-radio-group-root',
		'data-orientation',
		'data-disabled',
		'data-readonly',
		'data-required'
	]);

	function radioOf(event: Event) {
		const target = event.target;
		if (!(target instanceof Element)) return target;
		return target.closest('[data-radio-group-item="true"]') ?? target;
	}

	// The radio group of an element, for the handlers that every group shares.
	const GROUP = Symbol('radio group');

	/** The element of the group: its attributes, its props, and the props it hands the group. */
	class GroupPart extends PlainPart {
		readonly id: string;
		readonly group: RadioGroupContext;
		#connected = false;

		constructor(props: Record<string | symbol, unknown>, id: string, group: RadioGroupContext) {
			super(props, OWN_PROPS);
			this.id = id;
			this.group = group;
		}

		connect(element: Element | null) {
			// The id that the server gave can have no label. The first sync writes the right one.
			if (!this.#connected) element?.removeAttribute('aria-labelledby');
			this.#connected = true;
			super.connect(element);
			if (element) {
				(element as Element & { [GROUP]?: GroupPart })[GROUP] = this;
				onFormReset(element, this.group.reset);
			}
			writeBindable(this.props, 'element', element);
		}

		attributes(): Attributes {
			const group = this.group;
			return {
				id: this.id,
				// The server writes the root before its label: it gives the id that the first label takes.
				'aria-labelledby':
					this.props['aria-labelledby'] ??
					group.labelledBy ??
					(browser || this.props['aria-label'] ? undefined : `${this.id}-label`),
				'aria-orientation': group.orientation,
				'aria-required': group.isRequired,
				'aria-disabled': group.isDisabled,
				'aria-readonly': group.isReadOnly,
				'data-orientation': group.orientation,
				'data-disabled': group.isDisabled,
				'data-readonly': group.isReadOnly,
				'data-required': group.isRequired
			};
		}

		sync() {
			// The setters do nothing when the value is the same. They run untracked: what they
			// read of the group's own state must not make the effect run again.
			const props = this.props;
			const name = props.name as string | undefined;
			const form = props.form as string | undefined;
			const disabled = !!props.disabled;
			const readonly = !!props.readonly;
			const required = !!props.required;
			const orientation = (props.orientation ?? 'vertical') as RadioGroupOrientation;
			const group = this.group;
			untrack(() => {
				group.setName(name);
				group.setForm(form);
				group.setDisabled(disabled);
				group.setReadOnly(readonly);
				group.setRequired(required);
				group.setOrientation(orientation);
			});
			super.sync();
		}

		// The selection follows the focus, which is the rule that parts a radio group from every
		// other group in this library: the arrows do not only move, they answer the question.
		#move(nextValue: string | null) {
			if (nextValue === null) return;
			const group = this.group;
			group.setFocusVisible(true);
			group.focusValue(nextValue);
			group.selectValue(nextValue);
		}

		keydown(event: KeyboardEvent) {
			(this.props.onkeydown as ((event: KeyboardEvent) => void) | undefined)?.(event);
			if (event.defaultPrevented || isShortcut(event)) return;

			const group = this.group;
			const radio = radioOf(event);
			if (!group.isRegisteredElement(radio)) return;

			trackInteractionModality(event, radio as HTMLElement | null);

			if (group.isDisabled || isNativeDisabled(radio as Element | null)) return;

			const currentValue = group.focusedValue ?? group.selectedValue;
			// In horizontal orientation the arrows are physical: under RTL the visual "next" radio is
			// the previous one in DOM order (APG). Both axes work in either orientation, which is
			// what the APG describes and what a native radio group does.
			const rtl = isRtl(event.currentTarget as Element);
			const key = event.key;
			let next: string | null | undefined;
			if (key === 'ArrowDown' || key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
				next = group.getNextEnabledValue(currentValue, 1);
			} else if (key === 'ArrowUp' || key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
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
			trackInteractionModality(event, radioOf(event) as HTMLElement | null);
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
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import { takeField } from '../../primitives/field-context.js';
	import type { RadioGroupRootProps } from '../types.js';
	import { createRadioGroupContext, setRadioGroupContext } from './context.svelte.js';

	const generatedId = $props.id();

	// The bindable props are named only to declare them bindable. The group never assigns them,
	// so Svelte makes no prop signal for them; the group writes the bindings itself (see
	// `writeBindable`).
	let {
		value = $bindable(),
		element = $bindable(),
		context = $bindable(),
		...rest
	}: RadioGroupRootProps = $props();

	// The props object itself, not the rest proxy, as in `Toggle.Root`.
	// svelte-ignore state_referenced_locally
	// The server gets a copy of the props without the bindable ones: it puts them back, to render
	// their values.
	const givenProps = (
		browser ? rest.valueOf() : { ...rest, value, element, context }
	) as RadioGroupRootProps & Record<string | symbol, unknown>;
	const field = takeField();
	const ownProps = field?.merge(givenProps) ?? givenProps;

	const id = untrack(() => ownProps.id) ?? generatedId;
	const radioGroup = setRadioGroupContext(
		createRadioGroupContext(
			untrack(() => ({
				id,
				// `value` seeds the initial selection whenever it is supplied, bound or not.
				initialValue: ownProps.value ?? ownProps.defaultValue,
				name: ownProps.name,
				form: ownProps.form,
				isDisabled: ownProps.disabled,
				isReadOnly: ownProps.readonly,
				isRequired: ownProps.required,
				orientation: ownProps.orientation,
				onValueChange: (nextValue) => {
					// With `bind:value` this reaches the parent; without a binding the group keeps
					// the selection until the parent passes another `value`.
					writeBindable(ownProps, 'value', nextValue);
					if (nextValue != null) ownProps.onChange?.(nextValue);
				}
			}))
		)
	);

	writeBindable(ownProps, 'context', radioGroup);
	field?.track(() => radioGroup.selectedValue);

	// A parent that supplies `value` drives the selection, bound or not, also when the value comes
	// later, for example with the data. When it is `undefined` at the start, a later `undefined` changes
	// nothing: a component between the two gives it when it forgets what the group wrote.
	// A derived stops a spread that changes and gives the same value.
	const given = $derived(ownProps.value);
	const startsGiven = untrack(() => given !== undefined);
	$effect(() => {
		if (startsGiven || given !== undefined) radioGroup.setSelectedValue(given);
	});

	const part = new GroupPart(ownProps, id, radioGroup);

	// The client renders the group without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, read here so that a
	// bundler drops the server copy.
	const render = browser ? groupClient : groupServer;
</script>

{#snippet groupClient(part: GroupPart)}
	<!-- svelte-ignore a11y_interactive_supports_focus -->
	<div
		role="radiogroup"
		data-radio-group-root="true"
		onkeydown={handleKeyDown}
		onmousedown={handleMouseDown}
	>
		{@render syncedContent(part)}
	</div>
{/snippet}

{#snippet groupServer(part: GroupPart)}
	<div {...part.serverAttributes({ role: 'radiogroup', 'data-radio-group-root': 'true' })}>
		{@render (part.props.children as Snippet | undefined)?.()}
	</div>
{/snippet}

{@render render(part)}
