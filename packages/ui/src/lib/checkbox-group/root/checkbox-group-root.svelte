<script lang="ts" module>
	// The attributes that the group renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'role',
		'data-checkbox-group-root',
		'data-orientation',
		'data-disabled',
		'data-readonly',
		'data-required'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { untrack } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { CheckboxGroupRootProps } from '../types.js';
	import { createCheckboxGroupContext, setCheckboxGroupContext } from './context.svelte.js';

	const generatedId = $props.id();

	let {
		id,
		value = $bindable(),
		defaultValue,
		onChange,
		name,
		disabled: disabledProp = false,
		readonly: readOnlyProp = false,
		required: requiredProp = false,
		orientation = 'vertical',
		children,
		class: className = '',
		element = $bindable<HTMLDivElement | null>(null),
		context = $bindable(),
		'aria-labelledby': ariaLabelledBy,
		...restProps
	}: CheckboxGroupRootProps = $props();

	const instanceId = untrack(() => id) ?? generatedId;

	const checkboxGroup = setCheckboxGroupContext(
		createCheckboxGroupContext({
			// `value` seeds the initial selection whenever it is supplied, bound or not.
			initialValue: untrack(() => value) ?? untrack(() => defaultValue),
			name: (() => name)(),
			isDisabled: (() => disabledProp)(),
			isReadOnly: (() => readOnlyProp)(),
			isRequired: (() => requiredProp)(),
			orientation: (() => orientation)(),
			onValueChange: (nextValue) => {
				// One path for both usages: with `bind:value` this reaches the parent, and
				// without a binding the write stays local, so nothing here has to know
				// which one the caller chose.
				value = nextValue;
				onChange?.(nextValue);
			}
		})
	);

	context = checkboxGroup;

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

	// One effect for the five setters, which do nothing when the value is the same: an effect
	// each cost five effects per group for props that rarely change. The setters run untracked:
	// what they read of the group's own state must not make the effect run again.
	$effect(() => {
		const nextName = name;
		const nextDisabled = disabledProp;
		const nextReadOnly = readOnlyProp;
		const nextRequired = requiredProp;
		const nextOrientation = orientation;
		untrack(() => {
			checkboxGroup.setName(nextName);
			checkboxGroup.setDisabled(nextDisabled);
			checkboxGroup.setReadOnly(nextReadOnly);
			checkboxGroup.setRequired(nextRequired);
			checkboxGroup.setOrientation(nextOrientation);
		});
	});

	// A parent that supplies `value` drives the selection, bound or not. Latched at init,
	// not reactive — re-checking `value !== undefined` would switch this on the moment our
	// own write-back defines it, and a `defaultValue`-only group would start following the
	// echo of its own changes.
	const adoptsValueProp = untrack(() => value !== undefined);

	if (adoptsValueProp) {
		// The group starts with this value already: the first run has nothing to adopt.
		let adopted = untrack(() => value);
		$effect(() => {
			const next = value;
			if (next === adopted) return;
			adopted = undefined;
			checkboxGroup.setSelectedValues(next);
		});
	}

	// The client renders the group without a spread, a binding or a block for the children (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => (element = node as HTMLDivElement | null),
		() => children
	);
	// The template reads `sync` as a property (`sync ?? value`), not through `synced(value)`: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = BROWSER ? groupClient : groupServer;
</script>

{#snippet groupClient()}
	<div
		id={host.sync ?? instanceId}
		role="group"
		aria-labelledby={ariaLabelledBy ?? checkboxGroup.labelledBy}
		class={className}
		data-checkbox-group-root="true"
		data-orientation={checkboxGroup.orientation}
		data-disabled={checkboxGroup.isDisabled || undefined}
		data-readonly={checkboxGroup.isReadOnly || undefined}
		data-required={checkboxGroup.isRequired || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet groupServer()}
	<div
		{...restProps}
		id={instanceId}
		role="group"
		aria-labelledby={ariaLabelledBy ?? checkboxGroup.labelledBy}
		class={className}
		data-checkbox-group-root="true"
		data-orientation={checkboxGroup.orientation}
		data-disabled={checkboxGroup.isDisabled || undefined}
		data-readonly={checkboxGroup.isReadOnly || undefined}
		data-required={checkboxGroup.isRequired || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
