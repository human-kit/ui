<script>
	import { Tabs } from '@human-kit/ui/tabs';

	let { tick = 0 } = $props();
</script>

<Tabs.Root defaultValue="overview">
	<Tabs.List aria-label="Account sections {tick}">
		<Tabs.Tab value="overview">Overview</Tabs.Tab>
		<Tabs.Tab value="billing">Billing</Tabs.Tab>
		<Tabs.Tab value="settings" disabled={tick % 2 === 1}>Settings</Tabs.Tab>
	</Tabs.List>
	<Tabs.Panel value="overview">Overview content {tick}</Tabs.Panel>
	<Tabs.Panel value="billing">Billing content</Tabs.Panel>
	<Tabs.Panel value="settings">Settings content</Tabs.Panel>
</Tabs.Root>
