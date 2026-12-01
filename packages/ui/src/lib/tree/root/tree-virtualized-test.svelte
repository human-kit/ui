<script lang="ts">
	import Tree from '../index.js';

	type Props = {
		defaultExpandedKeys?: string[];
		selectionMode?: 'none' | 'single' | 'multiple';
	};

	let { defaultExpandedKeys = [], selectionMode = 'none' }: Props = $props();

	type Cycle = { id: string; name: string; embryos: { id: string; name: string }[] };

	// 300 cycles with 8 embryos each: 2700 nodes once every branch is open.
	const cycles: Cycle[] = Array.from({ length: 300 }, (_, cycleIndex) => {
		const cycle = String(cycleIndex + 1).padStart(3, '0');
		return {
			id: `cycle-${cycle}`,
			// No space in the name, so a typeahead query never hits Space (which toggles the row).
			name: `IVF-${cycle}`,
			embryos: Array.from({ length: 8 }, (_, embryoIndex) => ({
				id: `embryo-${cycle}-${embryoIndex + 1}`,
				name: `Embryo ${cycle}-${embryoIndex + 1}`
			}))
		};
	});
</script>

<Tree.Root
	aria-label="Cycles"
	items={cycles}
	{defaultExpandedKeys}
	{selectionMode}
	virtualizer={{ rowHeight: 24, overscan: 2 }}
	data-testid="tree"
	style="height: 240px; overflow: auto;"
>
	{#snippet children(cycle: Cycle)}
		<Tree.Item id={cycle.id} title={cycle.name} style="height: 24px; box-sizing: border-box;">
			<Tree.Label>{cycle.name}</Tree.Label>
			<Tree.Children>
				{#each cycle.embryos as embryo (embryo.id)}
					<Tree.Item
						id={embryo.id}
						title={embryo.name}
						style="height: 24px; box-sizing: border-box;"
					>
						<Tree.Label>{embryo.name}</Tree.Label>
					</Tree.Item>
				{/each}
			</Tree.Children>
		</Tree.Item>
	{/snippet}
</Tree.Root>
<button type="button">Outside</button>
