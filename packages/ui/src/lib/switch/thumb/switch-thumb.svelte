<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useSwitchContext } from '../root/context.js';

	type SwitchThumbProps = Omit<HTMLAttributes<HTMLSpanElement>, 'children' | 'class'> & {
		/** The content of the thumb. */
		children?: Snippet;
		class?: string;
	};

	// No default for `class`: a default costs a prop signal per thumb.
	let { children, class: className, ...restProps }: SwitchThumbProps = $props();

	const switchRoot = useSwitchContext();
</script>

<span
	{...restProps}
	data-switch-thumb="true"
	data-checked={switchRoot.isChecked || undefined}
	data-unchecked={!switchRoot.isChecked || undefined}
	data-pressed={switchRoot.pressed || undefined}
	data-disabled={switchRoot.isDisabled || undefined}
	data-readonly={switchRoot.isReadOnly || undefined}
	data-required={switchRoot.required || undefined}
	data-focused={switchRoot.focused || undefined}
	data-focus-visible={switchRoot.focusVisible || undefined}
	aria-hidden="true"
	class={className}
>
	{@render children?.()}
</span>
