<script lang="ts">
	import * as Accordion from '../accordion/index.parts.js';
	import { ButtonRoot } from '../button/index.js';
	import * as Collapsible from '../collapsible/index.parts.js';
	import * as Combobox from '../combobox/index.parts.js';
	import { LinkRoot } from '../link/index.js';
	import * as Select from '../select/index.parts.js';
	import * as Tabs from '../tabs/index.parts.js';
	import * as TimePicker from '../timepicker/index.parts.js';
	import { createToastManager, Toast } from '../toast/index.js';
	import * as Tooltip from '../tooltip/index.parts.js';

	/** Each part with its own button, which goes away when `gone` changes. */
	let { part, gone = false }: { part: string; gone?: boolean } = $props();

	const manager = createToastManager();
	manager.add({ title: 'Saved' });
	// Reads `gone`, thus the change that takes the button out also makes this prop stale.
	const off = () => gone && part === 'none';
</script>

{#if !gone}
	<div>
		{#if part === 'Button'}
			<ButtonRoot disabled={off()} pending={off()}>Go</ButtonRoot>
		{:else if part === 'Accordion'}
			<Accordion.Root>
				<Accordion.Item value="a" disabled={off()}>
					<Accordion.Header><Accordion.Trigger>Go</Accordion.Trigger></Accordion.Header>
				</Accordion.Item>
			</Accordion.Root>
		{:else if part === 'Collapsible'}
			<Collapsible.Root disabled={off()}>
				<Collapsible.Trigger>Go</Collapsible.Trigger>
			</Collapsible.Root>
		{:else if part === 'Select'}
			<Select.Root disabled={off()}><Select.Trigger>Go</Select.Trigger></Select.Root>
		{:else if part === 'Combobox'}
			<Combobox.Root disabled={off()}>
				<Combobox.Input aria-label="Fruit" />
				<Combobox.Trigger>Go</Combobox.Trigger>
			</Combobox.Root>
		{:else if part === 'Tabs'}
			<Tabs.Root>
				<Tabs.List><Tabs.Tab value="a" disabled={off()}>Go</Tabs.Tab></Tabs.List>
			</Tabs.Root>
		{:else if part === 'Link'}
			<LinkRoot href="#top" disabled={off()}>Go</LinkRoot>
		{:else if part === 'Tooltip'}
			<!-- Closed: an open one also writes state when its trigger goes, which throws. -->
			<Tooltip.Root disabled><Tooltip.Trigger disabled={off()}>Go</Tooltip.Trigger></Tooltip.Root>
		{:else if part === 'TimePicker'}
			<TimePicker.Root disabled={off()}><TimePicker.Trigger>Go</TimePicker.Trigger></TimePicker.Root
			>
		{:else if part === 'Toast'}
			<Toast.Provider {manager}>
				<Toast.Viewport>
					{#snippet children(toast)}
						<Toast.Root {toast}><Toast.Close disabled={off()}>Go</Toast.Close></Toast.Root>
					{/snippet}
				</Toast.Viewport>
			</Toast.Provider>
		{/if}
	</div>
{/if}
