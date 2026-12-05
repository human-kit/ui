<script lang="ts">
	import { Accordion } from '../index.js';
	import type { AccordionContext } from '../types.js';

	let { level = 3, shown = true }: { level?: 1 | 2 | 3 | 4 | 5 | 6; shown?: boolean } = $props();

	let root = $state<HTMLDivElement | null>(null);
	let item = $state<HTMLDivElement | null>(null);
	let header = $state<HTMLHeadingElement | null>(null);
	let trigger = $state<HTMLButtonElement | null>(null);
	let panel = $state<HTMLDivElement | null>(null);
	let context = $state<AccordionContext>();
</script>

<div id="host">
	<Accordion.Root defaultValue={['one']} bind:element={root} bind:context>
		<Accordion.Item value="one" bind:element={item}>
			{#if shown}
				<Accordion.Header {level} bind:element={header}
					><Accordion.Trigger bind:element={trigger}>One</Accordion.Trigger></Accordion.Header
				>
				<span data-after>After</span>
			{/if}
			<Accordion.Panel bind:element={panel}>One panel</Accordion.Panel>
		</Accordion.Item>
	</Accordion.Root>
</div>

<output data-testid="bound"
	>{[root, item, header, trigger, panel].map((node) => node?.tagName ?? 'none').join(',')}</output
>
<output data-testid="context">{context ? context.instanceId : 'none'}</output>
