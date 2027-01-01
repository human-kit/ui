<script lang="ts">
	import { Accordion } from '@human-kit/ui';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	const sections = [
		{
			value: 'shipping',
			label: 'Shipping & delivery',
			body: 'Orders ship within two business days. Tracking details are emailed as soon as the carrier scans your package.'
		},
		{
			value: 'returns',
			label: 'Returns & refunds',
			body: 'Unused items can be returned within 30 days. Refunds land on the original payment method within a week.'
		},
		{
			value: 'warranty',
			label: 'Warranty',
			body: 'Every product is covered by a one-year limited warranty against manufacturing defects.'
		}
	];
</script>

<Accordion.Root
	defaultValue={['shipping']}
	class="w-full max-w-md divide-y divide-neutral-200 overflow-hidden border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900"
>
	{#each sections as section (section.value)}
		<Accordion.Item value={section.value}>
			<Accordion.Header>
				<Accordion.Trigger
					class="group flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-neutral-900 outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-50 data-pressed:bg-neutral-100 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:outline-white"
				>
					{section.label}
					<ChevronDown
						class="size-4 shrink-0 text-neutral-500 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-data-open:rotate-180 group-data-open:duration-200 motion-reduce:transition-none"
					/>
				</Accordion.Trigger>
			</Accordion.Header>
			<Accordion.Panel
				class="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:h-0 data-ending-style:h-0 data-ending-style:duration-150 motion-reduce:transition-none"
			>
				<div
					class="border-t border-neutral-200 px-4 py-3 text-sm leading-6 text-neutral-600 dark:border-neutral-800 dark:text-neutral-300"
				>
					{section.body}
				</div>
			</Accordion.Panel>
		</Accordion.Item>
	{/each}
</Accordion.Root>
