<script lang="ts">
	import { Tabs } from '../index.js';
	import type { TabsOrientation } from '../types.js';

	let {
		listStyle = '',
		orientation = 'horizontal',
		dir = 'ltr'
	}: { listStyle?: string; orientation?: TabsOrientation; dir?: 'ltr' | 'rtl' } = $props();

	const values = ['one', 'two', 'three', 'four'];
</script>

<div {dir}>
	<Tabs.Root defaultValue="two" {orientation}>
		<Tabs.List
			aria-label="Sections"
			data-testid="list"
			style="position: relative; display: flex; box-sizing: border-box; flex-direction: {orientation ===
			'vertical'
				? 'column'
				: 'row'}; {listStyle}"
		>
			{#each values as value (value)}
				<Tabs.Tab {value} style="flex: none; width: 80px; height: 30px">{value}</Tabs.Tab>
			{/each}
			<Tabs.Indicator
				data-testid="indicator"
				style="position: absolute; top: 0; left: 0; pointer-events: none; translate: var(--active-tab-left) var(--active-tab-top); width: var(--active-tab-width); height: var(--active-tab-height)"
			/>
		</Tabs.List>
		{#each values as value (value)}
			<Tabs.Panel {value}>{value} panel</Tabs.Panel>
		{/each}
	</Tabs.Root>
</div>
