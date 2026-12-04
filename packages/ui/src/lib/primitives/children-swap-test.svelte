<script lang="ts">
	import { Button } from '../button/index.js';
	import { Dialog } from '../dialog/index.js';
	import { Popover } from '../popover/index.js';
	import { Drawer } from '../drawer/index.js';
	import { Toggle } from '../toggle/index.js';
	import { ToggleGroup } from '../toggle-group/index.js';
	import { Tabs } from '../tabs/index.js';
	import { Tooltip } from '../tooltip/index.js';

	let { second = false }: { second?: boolean } = $props();
</script>

{#snippet first()}<span data-content="first">First</span>{/snippet}
{#snippet other()}<span data-content="second">Second</span>{/snippet}
{#snippet firstItem()}<Toggle.Root value="a">First</Toggle.Root>{/snippet}
{#snippet otherItem()}<Toggle.Root value="b">Second</Toggle.Root>{/snippet}

<div id="dialog"><Dialog.Root children={second ? other : first} /></div>
<div id="popover"><Popover.Root children={second ? other : first} /></div>
<div id="drawer"><Drawer.Root children={second ? other : first} /></div>
<div id="group">
	<ToggleGroup.Root aria-label="Group" children={second ? otherItem : firstItem} />
</div>
<div id="panel">
	<Tabs.Root defaultValue="one">
		<Tabs.List aria-label="Sections">
			<Tabs.Tab value="one">One</Tabs.Tab>
		</Tabs.List>
		<Tabs.Panel value="one" children={second ? other : first} />
	</Tabs.Root>
</div>

<div id="button"><Button.Root children={second ? other : first} /></div>
<div id="toggle"><Toggle.Root children={second ? other : first} /></div>
<div id="tab">
	<Tabs.Root defaultValue="one">
		<Tabs.List aria-label="Tabs">
			<Tabs.Tab value="one" children={second ? other : first} />
		</Tabs.List>
	</Tabs.Root>
</div>
<div id="trigger">
	<Tooltip.Root>
		<Tooltip.Trigger children={second ? other : first} />
		<Tooltip.Content>Tip</Tooltip.Content>
	</Tooltip.Root>
</div>
