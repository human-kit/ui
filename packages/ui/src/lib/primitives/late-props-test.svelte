<script lang="ts">
	import { Button } from '../button/index.js';
	import { Toggle } from '../toggle/index.js';
	import { ToggleGroup } from '../toggle-group/index.js';
	import { Tabs } from '../tabs/index.js';

	// Props that each part gets through a spread: empty at mount, so each part mounts its copy
	// without the spread.
	let { extra = {} }: { extra?: Record<string, unknown> } = $props();
</script>

<div id="plain"><Button.Root {...extra}>Plain</Button.Root></div>
<div id="trigger"><Button.Root aria-expanded={false} {...extra}>Trigger</Button.Root></div>
<div id="toggle"><Toggle.Root {...extra}>Toggle</Toggle.Root></div>
<div id="group">
	<ToggleGroup.Root {...extra}>
		<Toggle.Root value="bold">Bold</Toggle.Root>
	</ToggleGroup.Root>
</div>
<div id="tabs">
	<Tabs.Root defaultValue="one">
		<Tabs.List aria-label="Sections">
			<Tabs.Tab value="one" {...extra}>One</Tabs.Tab>
		</Tabs.List>
		<Tabs.Panel value="one" {...extra}>One panel</Tabs.Panel>
	</Tabs.Root>
</div>
