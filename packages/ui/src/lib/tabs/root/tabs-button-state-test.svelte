<script lang="ts">
	import { Tabs } from '../index.js';

	let focusins = $state(0);
</script>

<Tabs.Root defaultValue="one">
	<Tabs.List aria-label="Sections">
		<Tabs.Tab value="one">One</Tabs.Tab>
		<Tabs.Tab value="two" onfocusin={() => focusins++}>Two</Tabs.Tab>
	</Tabs.List>
	<Tabs.Panel value="one">One panel</Tabs.Panel>
	<Tabs.Panel value="two">Two panel</Tabs.Panel>
</Tabs.Root>

<output data-testid="focusins">{focusins}</output>
