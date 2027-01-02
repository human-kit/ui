<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { PlainPart, type Attributes } from '../../primitives/checkable.svelte.js';
	import { onFormReset } from '../../primitives/form-reset.js';
	import type { CheckboxGroupContext } from './context.svelte.js';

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
		'disabled',
		'readonly',
		'required',
		'orientation',
		'element',
		'context',
		'role',
		'aria-labelledby',
		'data-checkbox-group-root',
		'data-orientation',
		'data-disabled',
		'data-readonly',
		'data-required'
	]);

	/** The element of the group: its attributes, its props, and the props it hands the group. */
	class GroupPart extends PlainPart {
		readonly id: string;
		readonly group: CheckboxGroupContext;
		#connected = false;

		constructor(props: Record<string | symbol, unknown>, id: string, group: CheckboxGroupContext) {
			super(props, OWN_PROPS);
			this.id = id;
			this.group = group;
		}

		connect(element: Element | null) {
			// The id that the server gave can have no label. The first sync writes the right one.
			if (!this.#connected) element?.removeAttribute('aria-labelledby');
			this.#connected = true;
			super.connect(element);
			if (element) onFormReset(element, this.group.reset);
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
			const disabled = !!props.disabled;
			const readonly = !!props.readonly;
			const required = !!props.required;
			const orientation = (props.orientation ?? 'vertical') as 'horizontal' | 'vertical';
			const group = this.group;
			untrack(() => {
				group.setName(name);
				group.setDisabled(disabled);
				group.setReadOnly(readonly);
				group.setRequired(required);
				group.setOrientation(orientation);
			});
			super.sync();
		}
	}
</script>

<script lang="ts">
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import { takeField } from '../../primitives/field-context.js';
	import RequiredSelect from '../../primitives/required-select.svelte';
	import type { CheckboxGroupRootProps } from '../types.js';
	import { createCheckboxGroupContext, setCheckboxGroupContext } from './context.svelte.js';

	const generatedId = $props.id();

	// The bindable props are named only to declare them bindable. The group never assigns them,
	// so Svelte makes no prop signal for them; the group writes the bindings itself (see
	// `writeBindable`).
	let {
		value = $bindable(),
		element = $bindable(),
		context = $bindable(),
		...rest
	}: CheckboxGroupRootProps = $props();

	// The props object itself, not the rest proxy, as in `Toggle.Root`.
	// svelte-ignore state_referenced_locally
	// The server gets a copy of the props without the bindable ones: it puts them back, to render
	// their values.
	const givenProps = (
		browser ? rest.valueOf() : { ...rest, value, element, context }
	) as CheckboxGroupRootProps & Record<string | symbol, unknown>;
	const field = takeField();
	const ownProps = field?.merge(givenProps) ?? givenProps;

	const id = untrack(() => ownProps.id) ?? generatedId;
	const checkboxGroup = setCheckboxGroupContext(
		createCheckboxGroupContext(
			untrack(() => ({
				id,
				// `value` seeds the initial selection whenever it is supplied, bound or not.
				initialValue: ownProps.value ?? ownProps.defaultValue,
				name: ownProps.name,
				isDisabled: ownProps.disabled,
				isReadOnly: ownProps.readonly,
				isRequired: ownProps.required,
				orientation: ownProps.orientation,
				onValueChange: (nextValue) => {
					// With `bind:value` this reaches the parent; without a binding the group keeps
					// the selection until the parent passes another `value`.
					writeBindable(ownProps, 'value', nextValue);
					ownProps.onChange?.(nextValue);
				}
			}))
		)
	);

	writeBindable(ownProps, 'context', checkboxGroup);
	field?.track(() => [...checkboxGroup.selectedValues]);
	// `ownProps` is a copy on the server. An assignment reaches the parent there, and Svelte renders
	// the parent again: a "select all" outside of the group then has its state in the HTML.
	if (!browser) context = checkboxGroup;

	// Marks the window in which a checkbox disappearing is a real change rather than the group
	// itself coming or going. `$effect.pre` because Svelte destroys an effect's children
	// before running that effect's own teardown, so an `onDestroy` here would fire *after*
	// every checkbox had already unregistered: this one is created while the script runs,
	// before the children exist, so it is first in destroy order and its cleanup lands ahead
	// of theirs. On the server it never runs, which is right too — there the checkboxes
	// unregister as the markup closes and nobody is listening any more.
	$effect.pre(() => {
		checkboxGroup.setLive(true);
		return () => checkboxGroup.setLive(false);
	});
	// A normal effect runs after the checkboxes left and came.
	$effect(() => checkboxGroup.settle());

	// A parent that supplies `value` drives the selection, bound or not, also when the value comes
	// later, for example with the data. When it is `undefined` at the start, a later `undefined` changes
	// nothing: a component between the two gives it when it forgets what the group wrote.
	// A derived stops a spread that changes and gives the same value.
	const given = $derived(ownProps.value);
	// The group starts with this value already: the first run has nothing to adopt.
	let adopted: unknown = untrack(() => given) ?? null;
	const startsGiven = adopted !== null;
	$effect(() => {
		// The copy reads each value: the group also follows an array that changes in place.
		const next = given && [...given];
		if ((startsGiven || next) && given !== adopted) checkboxGroup.setSelectedValues(next);
		adopted = null;
	});

	const part = new GroupPart(ownProps, id, checkboxGroup);

	// The client renders the group without a spread (see `syncRest`); the server renders the
	// same attributes with one. `browser` is a constant of the build, read here so that a
	// bundler drops the server copy.
	const render = browser ? groupClient : groupServer;
</script>

{#snippet groupClient(part: GroupPart)}
	<div role="group" data-checkbox-group-root="true">{@render syncedContent(part)}</div>
{/snippet}

{#snippet groupServer(part: GroupPart)}
	<div {...part.serverAttributes({ role: 'group', 'data-checkbox-group-root': 'true' })}>
		{@render (part.props.children as Snippet | undefined)?.()}
	</div>
{/snippet}

{#if checkboxGroup.isRequired && !checkboxGroup.isReadOnly}
	<RequiredSelect
		missing={checkboxGroup.isMissing}
		form={checkboxGroup.form}
		disabled={checkboxGroup.isDisabled}
		control={() => part.element}
		target={checkboxGroup.getFirstEnabled}
	/>
{/if}
{@render render(part)}
