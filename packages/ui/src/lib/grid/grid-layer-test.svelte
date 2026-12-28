<script lang="ts">
	import { Grid } from './index.js';
	import { menus } from './menu/index.js';
	import { cellNotes } from './notes/index.js';
	import { cellTooltips } from './tooltip/index.js';

	const items = [
		{ id: 1, name: 'Pear', about: 'A text that is too long for the width of its cell' },
		{ id: 2, name: 'Fig', about: 'Short' }
	];
</script>

<div data-box style="display: flex; gap: 12px; width: 300px">
	<Grid
		{items}
		aria-label="Test"
		{menus}
		tooltips={cellTooltips}
		notes={cellNotes}
		cellNotes={[{ row: 2, column: 'name', text: 'Ripe on Monday' }]}
		columns={[
			{ accessorKey: 'name', width: 100 },
			{ accessorKey: 'about', width: '1fr' }
		]}
	/>
</div>
