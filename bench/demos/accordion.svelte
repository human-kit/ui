<script>
	import { Accordion } from '@human-kit/ui/accordion';

	let { tick = 0 } = $props();
</script>

<Accordion.Root>
	<Accordion.Item value="overview">
		<Accordion.Header><Accordion.Trigger>Overview</Accordion.Trigger></Accordion.Header>
		<Accordion.Panel>Overview content</Accordion.Panel>
	</Accordion.Item>
	<Accordion.Item value="billing" disabled={tick % 2 === 1}>
		<Accordion.Header><Accordion.Trigger>Billing</Accordion.Trigger></Accordion.Header>
		<Accordion.Panel>Billing content</Accordion.Panel>
	</Accordion.Item>
	<Accordion.Item value="settings">
		<Accordion.Header><Accordion.Trigger>Settings {tick}</Accordion.Trigger></Accordion.Header>
		<Accordion.Panel>Settings content</Accordion.Panel>
	</Accordion.Item>
</Accordion.Root>
