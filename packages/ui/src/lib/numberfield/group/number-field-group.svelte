<script lang="ts" module>
	// The attributes that the group renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'role',
		'class',
		'onmousedown',
		'data-number-field-group',
		'data-disabled',
		'data-readonly',
		'data-required',
		'data-invalid',
		'data-focus-within',
		'data-scrubbing'
	]);

	function isTruthyDataAttribute(value: unknown) {
		return value === true || value === '' || value === 'true';
	}
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { cn } from '../../utils/cn.js';
	import { useNumberFieldContext } from '../root/context.js';

	type NumberFieldGroupProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
		children?: Snippet;
		class?: string;
	};

	let {
		children,
		class: className,
		onmousedown,
		'data-invalid': dataInvalid,
		...restProps
	}: NumberFieldGroupProps = $props();
	const numberField = useNumberFieldContext();

	function handleMouseDown(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (event.target instanceof HTMLInputElement) {
			onmousedown?.(event);
			return;
		}
		if (!numberField.isDisabled) {
			event.preventDefault();
			numberField.inputRef?.focus();
			numberField.syncFocusWithin();
		}
		onmousedown?.(event);
	}

	// The client renders the group without a spread or a block for the children (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(restProps, OWN_PROPS, undefined, undefined, () => children);
	// The template reads `sync` as a property (`sync ?? value`), not through `synced(value)`: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = BROWSER ? groupClient : groupServer;
</script>

{#snippet groupClient()}
	<div
		role={host.sync ?? 'group'}
		class={cn(className)}
		data-number-field-group="true"
		data-disabled={numberField.isDisabled || undefined}
		data-readonly={numberField.isReadOnly || undefined}
		data-required={numberField.isRequired || undefined}
		data-invalid={isTruthyDataAttribute(dataInvalid) || numberField.isInvalid || undefined}
		data-focus-within={numberField.focusWithin || undefined}
		data-scrubbing={numberField.scrubbing || undefined}
		onmousedown={handleMouseDown}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet groupServer()}
	<div
		{...restProps}
		role="group"
		class={cn(className)}
		data-number-field-group="true"
		data-disabled={numberField.isDisabled || undefined}
		data-readonly={numberField.isReadOnly || undefined}
		data-required={numberField.isRequired || undefined}
		data-invalid={isTruthyDataAttribute(dataInvalid) || numberField.isInvalid || undefined}
		data-focus-within={numberField.focusWithin || undefined}
		data-scrubbing={numberField.scrubbing || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
