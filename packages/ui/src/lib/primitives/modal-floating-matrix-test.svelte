<script lang="ts">
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import { Popover } from '../popover/index.js';
	import { ComboBox } from '../combobox/index.js';
	import { Select } from '../select/index.js';
	import { Menu } from '../menu/index.js';
	import { NavigationMenu } from '../navigation-menu/index.js';
	import { Portal } from '../portal/index.js';
	import { Tooltip } from '../tooltip/index.js';
	import DatePicker from '../datepicker/index.js';
	import DateRangePicker from '../daterangepicker/index.js';
	import TimePicker from '../timepicker/index.js';
	import { Mention } from '../mention/index.js';
	import { Grid } from '../grid/index.js';
	import { filtering } from '../grid/filter/index.js';
	import { menus } from '../grid/menu/index.js';
	import LocaleProvider from '../locale-provider/locale-provider.svelte';

	type Props = {
		floating:
			| 'combobox'
			| 'multi-combobox'
			| 'select'
			| 'menu'
			| 'menu-checkable'
			| 'navigation-menu'
			| 'popover'
			| 'bare-popover'
			| 'bare-portal'
			| 'tooltip'
			| 'datepicker'
			| 'daterangepicker'
			| 'timepicker'
			| 'mention'
			| 'grid-menu'
			| 'grid-filter';
		container:
			| 'dialog'
			| 'alertdialog'
			| 'drawer'
			| 'side-drawer'
			| 'nested-dialog'
			| 'modal-popover'
			| 'none';
	};

	let { floating, container }: Props = $props();

	const countries = [
		{ id: 'ar', name: 'Argentina' },
		{ id: 'br', name: 'Brazil' },
		{ id: 'ca', name: 'Canada' }
	];

	let picked = $state('');
	let barePortalOpen = $state(false);
</script>

<!-- The floating surface under test. Each variant has a trigger (`data-testid="floating-trigger"`)
     and writes what the user chose into `picked`. -->
{#snippet floatingSurface()}
	<LocaleProvider locale="en-US">
		{#if floating === 'combobox'}
			<ComboBox.Root trigger="press" onChange={(value) => (picked = String(value))}>
				<ComboBox.Input aria-label="Country" placeholder="Search countries..." />
				<ComboBox.Button data-testid="floating-trigger" aria-label="Show countries" />
				<ComboBox.Popover>
					<ComboBox.List emptyPlaceholder="No countries found">
						{#each countries as country (country.id)}
							<ComboBox.Item id={country.id} textValue={country.name}>{country.name}</ComboBox.Item>
						{/each}
					</ComboBox.List>
				</ComboBox.Popover>
			</ComboBox.Root>
		{:else if floating === 'multi-combobox'}
			<ComboBox.Root
				trigger="press"
				selectionMode="multiple"
				onChange={(value) => (picked = Array.isArray(value) ? value.join(',') : String(value))}
			>
				<ComboBox.Input aria-label="Countries" placeholder="Search countries..." />
				<ComboBox.Trigger data-testid="floating-trigger" aria-label="Show countries" />
				<ComboBox.Popover>
					<ComboBox.List emptyPlaceholder="No countries found">
						{#each countries as country (country.id)}
							<ComboBox.Item id={country.id} textValue={country.name}>{country.name}</ComboBox.Item>
						{/each}
					</ComboBox.List>
				</ComboBox.Popover>
			</ComboBox.Root>
		{:else if floating === 'select'}
			<Select.Root aria-label="Country" onChange={(value) => (picked = String(value))}>
				<Select.Trigger data-testid="floating-trigger"><Select.Value /></Select.Trigger>
				<Select.Popover>
					<Select.List>
						{#each countries as country (country.id)}
							<Select.Item id={country.id}>{country.name}</Select.Item>
						{/each}
					</Select.List>
				</Select.Popover>
			</Select.Root>
		{:else if floating === 'menu'}
			<Menu.Root>
				<Menu.Trigger data-testid="floating-trigger">Actions</Menu.Trigger>
				<Menu.Content>
					<Menu.Item value="edit" onAction={() => (picked = 'edit')}>Edit</Menu.Item>
					<Menu.Item value="copy" onAction={() => (picked = 'copy')}>Copy</Menu.Item>
				</Menu.Content>
			</Menu.Root>
		{:else if floating === 'menu-checkable'}
			<Menu.Root>
				<Menu.Trigger data-testid="floating-trigger">View</Menu.Trigger>
				<Menu.Content>
					<Menu.CheckboxItem onCheckedChange={(checked) => (picked = `grid:${checked}`)}>
						Show grid
					</Menu.CheckboxItem>
					<Menu.RadioGroup defaultValue="name" onValueChange={(value) => (picked = value)}>
						<Menu.RadioItem value="name">Name</Menu.RadioItem>
						<Menu.RadioItem value="date">Date</Menu.RadioItem>
					</Menu.RadioGroup>
				</Menu.Content>
			</Menu.Root>
		{:else if floating === 'popover'}
			<Popover.Root>
				<Popover.Trigger data-testid="floating-trigger">Open popover</Popover.Trigger>
				<Popover.Content nonModal aria-label="Details">
					<button type="button" onclick={() => (picked = 'popover-button')}>Pick popover</button>
				</Popover.Content>
			</Popover.Root>
		{:else if floating === 'bare-popover'}
			<!-- Neither a dialog role nor the marker: only the Portal tells the modal hide. -->
			<Popover.Root>
				<Popover.Trigger data-testid="floating-trigger">Open bare popover</Popover.Trigger>
				<Popover.Content nonModal role="presentation" data-top-layer={undefined}>
					<button type="button" onclick={() => (picked = 'bare-popover')}>Pick bare</button>
				</Popover.Content>
			</Popover.Root>
		{:else if floating === 'bare-portal'}
			<button type="button" data-testid="floating-trigger" onclick={() => (barePortalOpen = true)}>
				Open bare portal
			</button>
			{#if barePortalOpen}
				<Portal>
					<div
						role="group"
						aria-label="Bare portal"
						style="position: fixed; top: 8px; left: 8px; z-index: 100000;"
					>
						<button type="button" onclick={() => (picked = 'bare-portal')}>Pick portal</button>
					</div>
				</Portal>
			{/if}
		{:else if floating === 'navigation-menu'}
			<NavigationMenu.Root aria-label="Site">
				<NavigationMenu.List>
					<NavigationMenu.Item>
						<NavigationMenu.Trigger data-testid="floating-trigger">Products</NavigationMenu.Trigger>
						<NavigationMenu.Content style="background:white;padding:8px">
							<NavigationMenu.Link
								href="#phones"
								onclick={(event) => {
									event.preventDefault();
									picked = 'navigation-link';
								}}>Phones</NavigationMenu.Link
							>
						</NavigationMenu.Content>
					</NavigationMenu.Item>
				</NavigationMenu.List>
				<NavigationMenu.Viewport />
			</NavigationMenu.Root>
		{:else if floating === 'tooltip'}
			<Tooltip.Root delay={0}>
				<Tooltip.Trigger data-testid="floating-trigger">Hover me</Tooltip.Trigger>
				<Tooltip.Content>Tooltip text</Tooltip.Content>
			</Tooltip.Root>
		{:else if floating === 'datepicker'}
			<DatePicker.Root defaultValue="2026-02-10" onChange={(value) => (picked = String(value))}>
				<DatePicker.Input aria-label="Date input">
					{#snippet children(segment)}
						<DatePicker.Segment {segment} />
					{/snippet}
				</DatePicker.Input>
				<DatePicker.Trigger data-testid="floating-trigger">Open calendar</DatePicker.Trigger>
				<DatePicker.Popover aria-label="Calendar">
					<DatePicker.Calendar>
						<DatePicker.Grid>
							<DatePicker.GridHeader>
								{#snippet children(dayLabel: string)}
									<DatePicker.HeaderCell>{dayLabel}</DatePicker.HeaderCell>
								{/snippet}
							</DatePicker.GridHeader>
							<DatePicker.GridBody>
								{#snippet children(date: string)}
									<DatePicker.BodyCell {date} />
								{/snippet}
							</DatePicker.GridBody>
						</DatePicker.Grid>
					</DatePicker.Calendar>
				</DatePicker.Popover>
			</DatePicker.Root>
		{:else if floating === 'daterangepicker'}
			<DateRangePicker.Root
				defaultValue={{ start: '2026-02-10', end: '2026-02-12' }}
				onChange={(value) => (picked = value ? `${value.start}/${value.end}` : '')}
			>
				<DateRangePicker.Input part="start" aria-label="Start date">
					{#snippet children(segment)}
						<DateRangePicker.Segment part="start" {segment} />
					{/snippet}
				</DateRangePicker.Input>
				<DateRangePicker.Input part="end" aria-label="End date">
					{#snippet children(segment)}
						<DateRangePicker.Segment part="end" {segment} />
					{/snippet}
				</DateRangePicker.Input>
				<DateRangePicker.Trigger data-testid="floating-trigger"
					>Open calendar</DateRangePicker.Trigger
				>
				<DateRangePicker.Popover aria-label="Calendar">
					<DateRangePicker.Calendar>
						<DateRangePicker.Grid>
							<DateRangePicker.GridHeader>
								{#snippet children(dayLabel: string)}
									<DateRangePicker.HeaderCell>{dayLabel}</DateRangePicker.HeaderCell>
								{/snippet}
							</DateRangePicker.GridHeader>
							<DateRangePicker.GridBody>
								{#snippet children(date: string)}
									<DateRangePicker.BodyCell {date} />
								{/snippet}
							</DateRangePicker.GridBody>
						</DateRangePicker.Grid>
					</DateRangePicker.Calendar>
				</DateRangePicker.Popover>
			</DateRangePicker.Root>
		{:else if floating === 'timepicker'}
			<TimePicker.Root defaultValue="14:30" onChange={(value) => (picked = String(value))}>
				<TimePicker.Input aria-label="Time input">
					{#snippet children(segment)}
						<TimePicker.Segment {segment} />
					{/snippet}
				</TimePicker.Input>
				<TimePicker.Trigger data-testid="floating-trigger">Open time picker</TimePicker.Trigger>
				<TimePicker.Popover aria-label="Time picker">
					<TimePicker.Clock>
						{#snippet column(col)}
							<TimePicker.WheelColumn type={col.type} class="h-44">
								{#snippet children(option)}
									<TimePicker.WheelItem type={col.type} {option} />
								{/snippet}
							</TimePicker.WheelColumn>
						{/snippet}
					</TimePicker.Clock>
				</TimePicker.Popover>
			</TimePicker.Root>
		{:else if floating === 'mention'}
			<Mention.Root
				triggers={[{ char: '@', items: countries }]}
				onSelect={({ token }) => (picked = String(token.id))}
			>
				<Mention.Input data-testid="floating-trigger" aria-label="Message" />
				<Mention.Popup>
					<Mention.List>
						{#snippet children(country)}
							<Mention.Item item={country}>{country.name}</Mention.Item>
						{/snippet}
					</Mention.List>
				</Mention.Popup>
			</Mention.Root>
		{:else if floating === 'grid-menu'}
			<Grid
				items={countries}
				{menus}
				aria-label="Countries"
				style="height: 140px; width: 280px"
				columns={[{ accessorKey: 'name', header: 'Name' }]}
				headerMenu={(items) => [
					{ id: 'pick', label: 'Pick', onAction: () => (picked = 'grid-menu') },
					...items
				]}
			/>
		{:else if floating === 'grid-filter'}
			<Grid
				items={countries}
				{filtering}
				aria-label="Countries"
				style="height: 140px; width: 280px"
				columns={[{ accessorKey: 'name', header: 'Name', filter: 'set' }]}
				onFilterChange={() => (picked = 'grid-filter')}
			/>
		{/if}
	</LocaleProvider>
	<output data-testid="picked">{picked}</output>
{/snippet}

{#if container === 'none'}
	{@render floatingSurface()}
{:else if container === 'dialog' || container === 'alertdialog'}
	<Dialog.Root>
		<Dialog.Trigger data-testid="container-trigger">Open container</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content
				data-testid="container"
				role={container === 'alertdialog' ? 'alertdialog' : 'dialog'}
			>
				<Dialog.Title>Container</Dialog.Title>
				{@render floatingSurface()}
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if container === 'drawer' || container === 'side-drawer'}
	<Drawer.Root modal={container === 'drawer'}>
		<Drawer.Trigger data-testid="container-trigger">Open container</Drawer.Trigger>
		<Drawer.Portal>
			<Drawer.Overlay />
			<Drawer.Content data-testid="container" style="height: 360px; width: 360px;">
				<Drawer.Title>Container</Drawer.Title>
				{@render floatingSurface()}
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{:else if container === 'nested-dialog'}
	<Dialog.Root>
		<Dialog.Trigger data-testid="container-trigger">Open container</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content data-testid="outer-container">
				<Dialog.Title>Outer</Dialog.Title>
				<Dialog.Root>
					<Dialog.Trigger data-testid="inner-trigger">Open inner</Dialog.Trigger>
					<Dialog.Portal>
						<Dialog.Overlay />
						<Dialog.Content data-testid="container">
							<Dialog.Title>Inner</Dialog.Title>
							{@render floatingSurface()}
						</Dialog.Content>
					</Dialog.Portal>
				</Dialog.Root>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if container === 'modal-popover'}
	<Popover.Root>
		<Popover.Trigger data-testid="container-trigger">Open container</Popover.Trigger>
		<Popover.Content data-testid="container" aria-label="Container">
			{@render floatingSurface()}
		</Popover.Content>
	</Popover.Root>
{/if}
