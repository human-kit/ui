<script lang="ts">
	import type { HTMLAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';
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
</script>

{#if forceMount || checkbox.state !== 'unchecked'}
	{@const visible = checkbox.state !== 'unchecked'}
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
{/if}
