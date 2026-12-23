<script lang="ts">
	import { Drawer } from '../index.js';
	import { Slider } from '../../slider/index.js';
	import { ColorPicker } from '../../color-picker/index.js';
	import { Sortable } from '../../sortable/index.js';
	import type { DrawerSide } from './types.js';

	type Props = { side?: DrawerSide; control: 'slider' | 'area' | 'sortable' | 'scroller' };
	let { side = 'bottom', control }: Props = $props();
	const vertical = $derived(side === 'bottom' || side === 'top');
	let items = $state([
		{ id: 'a', label: 'A' },
		{ id: 'b', label: 'B' },
		{ id: 'c', label: 'C' }
	]);
</script>

<Drawer.Root defaultOpen {side}>
	<Drawer.Portal>
		<Drawer.Overlay />
		<Drawer.Content
			data-testid="drawer-content"
			style="height: 300px; width: 300px; background: white; display: flex; flex-direction: column;"
		>
			<Drawer.Title>Controls</Drawer.Title>
			<Drawer.Body style="padding: 24px; flex: 1;">
				{#if control === 'slider'}
					<!-- On the axis of the drawer, so that the two compete. -->
					<Slider.Root
						defaultValue={50}
						orientation={vertical ? 'vertical' : 'horizontal'}
						aria-label="Level"
						style={vertical ? 'height: 160px;' : 'width: 240px;'}
					>
						<Slider.Track
							data-testid="track"
							style={vertical
								? 'height: 160px; width: 8px; display: block; position: relative;'
								: 'width: 240px; height: 8px; display: block; position: relative;'}
						>
							<Slider.Fill />
							<Slider.Thumb data-testid="thumb" style="width: 20px; height: 20px;" />
						</Slider.Track>
					</Slider.Root>
				{:else if control === 'area'}
					<ColorPicker.Root defaultValue="#3366cc">
						<ColorPicker.Area
							data-testid="area"
							style="width: 200px; height: 120px; display: block; position: relative;"
						>
							<ColorPicker.AreaThumb style="width: 16px; height: 16px;" />
						</ColorPicker.Area>
					</ColorPicker.Root>
				{:else if control === 'sortable'}
					<Sortable.Root touchDelay={120}>
						<Sortable.List id="list" label="Letters" bind:items data-testid="list">
							{#each items as entry (entry.id)}
								<Sortable.Item id={entry.id} data-testid={`item-${entry.id}`} style="height: 40px;">
									{entry.label}
								</Sortable.Item>
							{/each}
						</Sortable.List>
					</Sortable.Root>
				{:else}
					<div
						data-testid="scroller"
						tabindex="0"
						style="width: 200px; height: 60px; overflow-x: auto; overflow-y: hidden; white-space: nowrap;"
					>
						<div style="width: 800px; height: 40px;">A wide row</div>
					</div>
				{/if}
			</Drawer.Body>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
