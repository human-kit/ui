<script lang="ts">
	import { Menu } from '../index.js';

	type Props = {
		/** The `closeOnSelect` of the Root. */
		closeOnSelect?: boolean;
		/** The `closeOnSelect` of the "Sort by" group. */
		groupCloseOnSelect?: boolean;
		/** Disables the whole "Sort by" group. */
		groupDisabled?: boolean;
		withSubmenu?: boolean;
		onCheckedChange?: (name: string, checked: boolean) => void;
		onValueChange?: (name: string, value: string) => void;
	};

	let {
		closeOnSelect = true,
		groupCloseOnSelect,
		groupDisabled = false,
		withSubmenu = false,
		onCheckedChange,
		onValueChange
	}: Props = $props();

	let rulers = $state(false);
	let sort = $state('name');
	let wrap = $state(true);
	let density = $state('compact');
</script>

<Menu.Root {closeOnSelect}>
	<Menu.Trigger>View</Menu.Trigger>
	<Menu.Content>
		<Menu.CheckboxItem
			value="grid"
			defaultChecked
			onCheckedChange={(checked) => onCheckedChange?.('grid', checked)}
		>
			<Menu.ItemIndicator data-testid="grid-indicator" />
			Show grid
		</Menu.CheckboxItem>
		<Menu.CheckboxItem
			value="rulers"
			bind:checked={rulers}
			onCheckedChange={(checked) => onCheckedChange?.('rulers', checked)}
		>
			<Menu.ItemIndicator forceMount data-testid="rulers-indicator">
				<span>on</span>
			</Menu.ItemIndicator>
			Show rulers
		</Menu.CheckboxItem>
		<Menu.CheckboxItem
			value="snap"
			disabled
			onCheckedChange={(checked) => onCheckedChange?.('snap', checked)}
		>
			Snap to grid
		</Menu.CheckboxItem>
		<Menu.CheckboxItem
			value="autosave"
			closeOnSelect
			onCheckedChange={(checked) => onCheckedChange?.('autosave', checked)}
		>
			Autosave
		</Menu.CheckboxItem>
		<Menu.Separator />
		<Menu.RadioGroup
			bind:value={sort}
			closeOnSelect={groupCloseOnSelect}
			disabled={groupDisabled}
			onValueChange={(value) => onValueChange?.('sort', value)}
		>
			<Menu.GroupLabel>Sort by</Menu.GroupLabel>
			<Menu.RadioItem value="name">
				<Menu.ItemIndicator data-testid="name-indicator" />
				Name
			</Menu.RadioItem>
			<Menu.RadioItem value="date">Date</Menu.RadioItem>
			<Menu.RadioItem value="size" disabled>Size</Menu.RadioItem>
		</Menu.RadioGroup>
		<Menu.RadioGroup
			defaultValue="light"
			onValueChange={(value) => onValueChange?.('theme', value)}
		>
			<Menu.GroupLabel>Theme</Menu.GroupLabel>
			<Menu.RadioItem value="light">Light</Menu.RadioItem>
			<Menu.RadioItem value="dark" closeOnSelect={false}>Dark</Menu.RadioItem>
		</Menu.RadioGroup>

		{#if withSubmenu}
			<Menu.SubmenuRoot>
				<Menu.SubmenuTrigger value="more">More options</Menu.SubmenuTrigger>
				<Menu.Content>
					<Menu.CheckboxItem value="wrap" bind:checked={wrap}>Word wrap</Menu.CheckboxItem>
					<Menu.RadioGroup bind:value={density}>
						<Menu.RadioItem value="compact">Compact</Menu.RadioItem>
						<Menu.RadioItem value="comfortable">Comfortable</Menu.RadioItem>
					</Menu.RadioGroup>
				</Menu.Content>
			</Menu.SubmenuRoot>
		{/if}
	</Menu.Content>
</Menu.Root>

<button type="button" onclick={() => (rulers = !rulers)}>Toggle rulers outside</button>
<button type="button" onclick={() => (sort = 'date')}>Sort by date outside</button>
<output data-testid="rulers">{rulers}</output>
<output data-testid="sort">{sort}</output>
<output data-testid="wrap">{wrap}</output>
<output data-testid="density">{density}</output>
