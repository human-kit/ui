<script lang="ts" module>
	// The attributes that the indicator renders itself: a prop of the same name does not replace
	// them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'hidden',
		'aria-hidden',
		'data-checkbox-indicator',
		'data-checked',
		'data-unchecked',
		'data-indeterminate',
		'data-pressed',
		'data-disabled',
		'data-readonly',
		'data-required',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { useCheckboxContext } from '../root/context.js';

	type CheckboxIndicatorProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
		/**
		 * Keeps the indicator in the DOM even while the checkbox is unchecked.
		 * @default false
		 */
		forceMount?: boolean;
		children?: Snippet;
		class?: string;
	};

	// No defaults in the destructuring: each default costs a prop signal per instance, and a page
	// can mount a thousand indicators.
	let { forceMount, children, class: className, ...restProps }: CheckboxIndicatorProps = $props();

	const checkbox = useCheckboxContext();

	// The client renders the indicator without a spread or a block for the children (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(restProps, OWN_PROPS, undefined, undefined, () => children);
	// The template reads `sync` as a property (`sync ?? value`), not through `synced(value)`: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = BROWSER ? indicatorClient : indicatorServer;
</script>

{#snippet indicatorClient(visible: boolean)}
	<span
		data-checkbox-indicator={host.sync ?? 'true'}
		data-checked={checkbox.isChecked || undefined}
		data-unchecked={!visible || undefined}
		data-indeterminate={checkbox.isIndeterminate || undefined}
		data-pressed={checkbox.pressed || undefined}
		data-disabled={checkbox.isDisabled || undefined}
		data-readonly={checkbox.isReadOnly || undefined}
		data-required={checkbox.required || undefined}
		data-focused={checkbox.focused || undefined}
		data-focus-visible={checkbox.focusVisible || undefined}
		hidden={!visible}
		aria-hidden={!visible ? 'true' : undefined}
		class={className}
	>
		{@render hostContent(host)}
	</span>
{/snippet}

{#snippet indicatorServer(visible: boolean)}
	<span
		{...restProps}
		data-checkbox-indicator="true"
		data-checked={checkbox.isChecked || undefined}
		data-unchecked={!visible || undefined}
		data-indeterminate={checkbox.isIndeterminate || undefined}
		data-pressed={checkbox.pressed || undefined}
		data-disabled={checkbox.isDisabled || undefined}
		data-readonly={checkbox.isReadOnly || undefined}
		data-required={checkbox.required || undefined}
		data-focused={checkbox.focused || undefined}
		data-focus-visible={checkbox.focusVisible || undefined}
		hidden={!visible}
		aria-hidden={!visible ? 'true' : undefined}
		class={className}
	>
		{@render children?.()}
	</span>
{/snippet}

{#if forceMount || checkbox.state !== 'unchecked'}
	{@render render(checkbox.state !== 'unchecked')}
{/if}
