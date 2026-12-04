<script lang="ts">
	import { Button } from '../button/index.js';
	import { Toggle } from '../toggle/index.js';
	import { ToggleGroup } from '../toggle-group/index.js';
	import { Tabs } from '../tabs/index.js';
	import { Collapsible } from '../collapsible/index.js';
	import { Accordion } from '../accordion/index.js';
	import { Slider } from '../slider/index.js';

	// Props that each part gets through a spread: empty at mount, so each part mounts its copy
	// without the spread.
	let {
		extra = {},
		level = 3
	}: { extra?: Record<string, unknown>; level?: 1 | 2 | 3 | 4 | 5 | 6 } = $props();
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
<div id="collapsible">
	<Collapsible.Root defaultOpen {...extra}>
		<Collapsible.Trigger {...extra}>Details</Collapsible.Trigger>
		<Collapsible.Panel {...extra}>Details panel</Collapsible.Panel>
	</Collapsible.Root>
</div>
<div id="accordion">
	<Accordion.Root defaultValue={['one']} {...extra}>
		<Accordion.Item value="one" {...extra}>
			<Accordion.Header {level} {...extra}
				><Accordion.Trigger {...extra}>One</Accordion.Trigger></Accordion.Header
			>
			<Accordion.Panel {...extra}>One panel</Accordion.Panel>
		</Accordion.Item>
	</Accordion.Root>
</div>
<div id="slider">
	<Slider.Root defaultValue={50} {...extra}>
		<Slider.Label {...extra}>Volume</Slider.Label>
		<Slider.Output {...extra} />
		<Slider.Track {...extra}>
			<Slider.Fill {...extra} />
			<Slider.Thumb {...extra} />
		</Slider.Track>
	</Slider.Root>
</div>
