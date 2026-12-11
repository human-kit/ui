<script lang="ts">
	import { Menu } from '../index.js';

	// The items sit straight in the Root, not in a portalled Content, so the server renders them.
	// A real page renders them only after the menu opens; this checks their markup on the server.
	// The plain `role="menu"` wrapper gives the items the parent that ARIA requires.
</script>

<Menu.Root>
	<div role="menu" aria-label="View">
		<Menu.Item value="edit">Edit</Menu.Item>
		<Menu.CheckboxItem value="grid" defaultChecked>
			<Menu.ItemIndicator data-testid="grid-indicator" />
			Show grid
		</Menu.CheckboxItem>
		<Menu.CheckboxItem value="rulers" checked={false} disabled>
			<Menu.ItemIndicator forceMount data-testid="rulers-indicator" />
			Show rulers
		</Menu.CheckboxItem>
		<Menu.RadioGroup defaultValue="date">
			<Menu.GroupLabel>Sort by</Menu.GroupLabel>
			<Menu.RadioItem value="name">Name</Menu.RadioItem>
			<Menu.RadioItem value="date">
				<Menu.ItemIndicator data-testid="date-indicator" />
				Date
			</Menu.RadioItem>
		</Menu.RadioGroup>
		<Menu.RadioGroup value="b" disabled>
			<Menu.RadioItem value="a">A</Menu.RadioItem>
		</Menu.RadioGroup>
	</div>
</Menu.Root>
