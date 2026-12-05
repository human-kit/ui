<script lang="ts">
	import { Button } from '../button/index.js';
	import { Toggle } from '../toggle/index.js';
	import { Tabs } from '../tabs/index.js';
	import { Tooltip } from '../tooltip/index.js';

	let { second = false }: { second?: boolean } = $props();
	let clicks = $state(0);
</script>

{#snippet first()}<span data-content>First</span>{/snippet}
{#snippet other()}<span data-content>Second</span>{/snippet}

<div id="button">
	<Button.Root title="Count" onclick={() => clicks++} children={second ? other : first} />
</div>
<div id="toggle"><Toggle.Root data-extra="yes" children={second ? other : first} /></div>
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
<output data-testid="clicks">{clicks}</output>
