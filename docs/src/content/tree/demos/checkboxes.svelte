<script lang="ts">
	import { Tree } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Minus from '@lucide/svelte/icons/minus';

	let selectedKeys = $state<Set<string | number>>(new Set(['weekly']));

	const itemClass =
		'flex w-full items-center gap-1.5 py-1 pr-2 text-sm font-medium text-neutral-700 outline-none data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-focus-visible:bg-neutral-100 data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 data-focus-visible:outline-solid dark:text-neutral-300 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:bg-neutral-800 dark:data-focus-visible:outline-white';
	const checkboxClass =
		'touch-target group inline-flex size-4 shrink-0 items-center justify-center border border-neutral-300 bg-white text-white transition-[color,background-color,border-color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 data-checked:border-neutral-900 data-checked:bg-neutral-900 data-indeterminate:border-neutral-900 data-indeterminate:bg-neutral-900 dark:border-neutral-600 dark:bg-neutral-900 dark:data-checked:border-white dark:data-checked:bg-white dark:data-checked:text-neutral-900 dark:data-indeterminate:border-white dark:data-indeterminate:bg-white dark:data-indeterminate:text-neutral-900';
</script>

{#snippet checkbox(title: string)}
	<Tree.Checkbox aria-label={`Select ${title}`} class={checkboxClass}>
		<Tree.CheckboxIndicator>
			<Check class="size-3 group-data-indeterminate:hidden" />
			<Minus class="size-3 group-data-checked:hidden" />
		</Tree.CheckboxIndicator>
	</Tree.Checkbox>
{/snippet}

<!-- A leaf has no trigger. Without its space, the checkbox of a child is before the one of its
     parent. -->
{#snippet leafSpace()}
	<span class="size-5 shrink-0"></span>
{/snippet}

<div class="w-full max-w-sm">
	<Tree.Root
		aria-label="Report files"
		selectionMode="multiple"
		selectionPropagation="descendants"
		bind:selectedKeys
		defaultExpandedKeys={['reports']}
		class="space-y-1"
	>
		<Tree.Item id="reports" title="Reports" class={itemClass}>
			<Tree.Trigger
				aria-label="Toggle Reports"
				class="touch-target group inline-flex size-5 shrink-0 items-center justify-center text-current opacity-60 outline-none transition-opacity duration-100 hover:opacity-100 active:opacity-40 data-pressed:duration-0 not-data-expanded:data-pressed:opacity-40"
			>
				<ChevronRight class="size-3.5 transition-transform group-data-expanded:rotate-90" />
			</Tree.Trigger>
			{@render checkbox('Reports')}
			<Tree.Label>Reports</Tree.Label>
			<Tree.Children class="mt-1 space-y-1">
				<Tree.Item id="weekly" title="Weekly report" class={itemClass}>
					{@render leafSpace()}
					{@render checkbox('Weekly report')}
					<Tree.Label>Weekly report</Tree.Label>
				</Tree.Item>
				<Tree.Item id="budget" title="Budget" class={itemClass}>
					{@render leafSpace()}
					{@render checkbox('Budget')}
					<Tree.Label>Budget</Tree.Label>
				</Tree.Item>
			</Tree.Children>
		</Tree.Item>
	</Tree.Root>
</div>
