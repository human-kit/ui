<script lang="ts">
	import {
		Accordion,
		Breadcrumbs,
		Button,
		Calendar,
		Checkbox,
		Clock,
		Collapsible,
		ColorPicker,
		ComboBox,
		Command,
		Dialog,
		Drawer,
		Dropzone,
		ListBox,
		Menu,
		Menubar,
		NavigationMenu,
		NumberField,
		Popover,
		PreviewCard,
		RadioGroup,
		Reasoning,
		SearchField,
		Select,
		Sortable,
		Stepper,
		Switch,
		TagsInput,
		Table,
		Tabs,
		TimePicker,
		Toast,
		Toggle,
		Tooltip,
		Tree,
		type ToastManager
	} from '../index.js';
	import { Composer } from '../composer/index.js';

	/** One of each part that a person presses, in a page that scrolls. */
	let {
		group,
		disabled = false,
		onSection = () => {}
	}: {
		group: 'buttons' | 'fields' | 'collections' | 'menu' | 'content';
		disabled?: boolean;
		onSection?: () => void;
	} = $props();

	let manager = $state<ToastManager>();
	$effect(() => {
		if (group === 'buttons') manager?.add({ title: 'Saved', timeout: 0 });
	});
</script>

<div style="padding: 24px; height: 4000px; font: 16px/1.5 sans-serif;">
	{#if group === 'buttons'}
		<Button.Root data-testid="button" {disabled}>Save the file</Button.Root>
		<Toggle.Root data-testid="toggle" {disabled}>Bold text</Toggle.Root>
		<Dialog.Root><Dialog.Trigger data-testid="dialog">Open dialog</Dialog.Trigger></Dialog.Root>
		<Command.Root>
			<Command.Dialog>
				<Command.Trigger data-testid="command-trigger">Open commands</Command.Trigger>
			</Command.Dialog>
		</Command.Root>
		<Drawer.Root><Drawer.Trigger data-testid="drawer">Open drawer</Drawer.Trigger></Drawer.Root>
		<Popover.Root>
			<Popover.Trigger data-testid="popover">Open popover</Popover.Trigger>
		</Popover.Root>
		<Menu.Root><Menu.Trigger data-testid="menu">Open menu</Menu.Trigger></Menu.Root>
		<Menubar.Root aria-label="Editor">
			<Menubar.Menu value="file">
				<Menubar.Trigger data-testid="menubar">Open file menu</Menubar.Trigger>
			</Menubar.Menu>
		</Menubar.Root>
		<Tooltip.Root><Tooltip.Trigger data-testid="tooltip">Hint text</Tooltip.Trigger></Tooltip.Root>
		<Collapsible.Root>
			<Collapsible.Trigger data-testid="collapsible">Show details</Collapsible.Trigger>
		</Collapsible.Root>
		<Accordion.Root>
			<Accordion.Item value="a">
				<Accordion.Header>
					<Accordion.Trigger data-testid="accordion">Shipping terms</Accordion.Trigger>
				</Accordion.Header>
			</Accordion.Item>
		</Accordion.Root>
		<Tabs.Root defaultValue="a">
			<Tabs.List aria-label="Tabs">
				<Tabs.Tab value="a">Profile page</Tabs.Tab>
				<Tabs.Tab value="b" data-testid="tab">Security page</Tabs.Tab>
			</Tabs.List>
		</Tabs.Root>
		<Breadcrumbs.Root>
			<Breadcrumbs.List>
				<Breadcrumbs.Item>
					<Breadcrumbs.Link
						href="#press"
						data-testid="link"
						onclick={(event) => event.preventDefault()}
					>
						Accessibility guide
					</Breadcrumbs.Link>
				</Breadcrumbs.Item>
			</Breadcrumbs.List>
		</Breadcrumbs.Root>
		<Stepper.Root linear={false}>
			<Stepper.List>
				<Stepper.Item value="a">
					<Stepper.Trigger data-testid="wizard-step">Account step</Stepper.Trigger>
				</Stepper.Item>
				<Stepper.Item value="b"><Stepper.Trigger>Review step</Stepper.Trigger></Stepper.Item>
			</Stepper.List>
			<Stepper.Next data-testid="wizard-next">Next step</Stepper.Next>
		</Stepper.Root>
		<NavigationMenu.Root aria-label="Site">
			<NavigationMenu.List>
				<NavigationMenu.Item>
					<NavigationMenu.Trigger data-testid="nav-trigger" {disabled}>
						Products list
					</NavigationMenu.Trigger>
					<NavigationMenu.Content>Panel</NavigationMenu.Content>
				</NavigationMenu.Item>
				<NavigationMenu.Item>
					<NavigationMenu.Link
						href="#press"
						data-testid="nav-link"
						onclick={(event) => event.preventDefault()}
					>
						Pricing page
					</NavigationMenu.Link>
				</NavigationMenu.Item>
			</NavigationMenu.List>
		</NavigationMenu.Root>
		<PreviewCard.Root>
			<PreviewCard.Trigger
				href="#press"
				data-testid="preview-link"
				onclick={(event) => event.preventDefault()}
			>
				Ada Lovelace
			</PreviewCard.Trigger>
		</PreviewCard.Root>
		<Dropzone data-testid="dropzone" onclick={(event) => event.preventDefault()} {disabled}>
			Choose some files
		</Dropzone>
		<Reasoning.Root defaultOpen>
			<Reasoning.Trigger data-testid="reasoning">Thought process</Reasoning.Trigger>
			<Reasoning.Content style="height: 180px; overflow-y: auto;">
				<Reasoning.JumpToLatest data-testid="jump" style="position: sticky; top: 0;">
					Jump to latest
				</Reasoning.JumpToLatest>
				<Reasoning.Steps aria-label="Steps">
					<Reasoning.Step status="error" label="Read the page">
						<Reasoning.StepRetry data-testid="step-retry">Retry step</Reasoning.StepRetry>
						<Reasoning.StepInput value="text">
							<Reasoning.StepCopy data-testid="step-copy">Copy input</Reasoning.StepCopy>
						</Reasoning.StepInput>
					</Reasoning.Step>
				</Reasoning.Steps>
				<p style="height: 600px;">Text</p>
			</Reasoning.Content>
		</Reasoning.Root>
		<Toast.Provider bind:manager>
			<Toast.Viewport style="position: static;">
				{#snippet children(toast)}
					<Toast.Root {toast}>
						<Toast.Content>
							<Toast.Title />
						</Toast.Content>
						<Toast.Action data-testid="toast-action">Undo that</Toast.Action>
						<Toast.Close data-testid="toast-close">Close it</Toast.Close>
					</Toast.Root>
				{/snippet}
			</Toast.Viewport>
		</Toast.Provider>
	{:else if group === 'fields'}
		<Checkbox.Root
			data-testid="checkbox"
			aria-label="Check"
			style="display: inline-block; width: 40px; height: 40px;"
		/>
		<Switch.Root
			data-testid="switch"
			aria-label="Switch"
			style="display: inline-block; width: 40px; height: 40px;"
		/>
		<RadioGroup.Root aria-label="Radios">
			<RadioGroup.Item
				value="a"
				data-testid="radio"
				aria-label="Radio"
				style="display: inline-block; width: 40px; height: 40px;"
			/>
		</RadioGroup.Root>
		<NumberField.Root value={5}>
			<NumberField.Input aria-label="Number" />
			<NumberField.Increment data-testid="increment">More of it</NumberField.Increment>
		</NumberField.Root>
		<SearchField.Root value="text">
			<SearchField.Input aria-label="Search" />
			<SearchField.Clear data-testid="search-clear">Clear it</SearchField.Clear>
		</SearchField.Root>
		<Select.Root>
			<Select.Trigger data-testid="select" aria-label="Fruit">Choose a fruit</Select.Trigger>
		</Select.Root>
		<ComboBox.Root>
			<ComboBox.Input aria-label="Country" />
			<ComboBox.Trigger data-testid="combobox">Show options</ComboBox.Trigger>
		</ComboBox.Root>
		<TagsInput.Root defaultValue={['one', 'two']} aria-label="Labels">
			<TagsInput.Control>
				<TagsInput.Tags>
					{#snippet children({ item })}
						<TagsInput.Tag>
							{item.label}
							<TagsInput.TagRemove data-testid="tag-remove-{item.label}" />
						</TagsInput.Tag>
					{/snippet}
				</TagsInput.Tags>
				<TagsInput.Input />
			</TagsInput.Control>
			<TagsInput.Clear data-testid="tags-clear" />
		</TagsInput.Root>
		<TimePicker.Root>
			<TimePicker.Trigger data-testid="time-trigger">Choose a time</TimePicker.Trigger>
		</TimePicker.Root>
		<ColorPicker.Root defaultValue="#16a34a">
			<ColorPicker.SwatchList>
				<ColorPicker.Swatch
					color="#dc2626"
					data-testid="swatch"
					style="width: 100px; height: 40px;"
				>
					Red color
				</ColorPicker.Swatch>
			</ColorPicker.SwatchList>
			<ColorPicker.EyeDropper data-testid="eye-dropper" onclick={(event) => event.preventDefault()}>
				Pick a color
			</ColorPicker.EyeDropper>
		</ColorPicker.Root>
		<Composer.Root>
			<Composer.Toolbar aria-label="Formatting">
				<Composer.Toggle mark="bold" data-testid="composer-toggle">Bold text</Composer.Toggle>
			</Composer.Toolbar>
			<Composer.Content aria-label="Message" />
		</Composer.Root>
	{:else if group === 'collections'}
		<Command.Root
			items={[
				{ id: 'new', label: 'New file' },
				{ id: 'home', label: 'Start page', href: '#home' }
			]}
		>
			<Command.Input aria-label="Search commands" />
			<Command.List>
				{#snippet children(item)}
					<Command.Item {item} data-testid={`command-${item.id}`} />
				{/snippet}
			</Command.List>
		</Command.Root>
		<ListBox.Root aria-label="Fruits" selectionMode="multiple">
			<ListBox.Item id="a" data-testid="option">Green apple</ListBox.Item>
			<ListBox.Item id="b" data-testid="option-b">Banana split</ListBox.Item>
		</ListBox.Root>
		<Tree.Root aria-label="Files" selectionMode="single">
			<Tree.Item id="docs" title="Documents"><Tree.Label>Documents folder</Tree.Label></Tree.Item>
		</Tree.Root>
		<Calendar.Root defaultValue="2026-03-10">
			<Calendar.TriggerNext data-testid="calendar-next">Next month</Calendar.TriggerNext>
			<Calendar.Grid>
				<Calendar.GridBody>
					{#snippet children(date: string)}
						<Calendar.BodyCell {date} data-cell={date} />
					{/snippet}
				</Calendar.GridBody>
			</Calendar.Grid>
		</Calendar.Root>
		<Sortable.Root>
			<Sortable.List id="rows" items={[{ id: 'a' }]}>
				<Sortable.Item id="a">
					<Sortable.Handle data-testid="handle">Move row</Sortable.Handle>
				</Sortable.Item>
			</Sortable.List>
			<Sortable.List id="cards" items={[{ id: 'b' }]}>
				<Sortable.Item id="b" data-testid="sortable-item">
					Card
					<button type="button" data-testid="in-sortable-item">Edit</button>
				</Sortable.Item>
			</Sortable.List>
		</Sortable.Root>
		<Table.Root aria-label="People">
			<Table.Header>
				<Table.Row>
					<Table.Column id="name" rowHeader>
						<Table.ColumnHeaderCell>
							<Table.SortTrigger data-testid="sort">Name column</Table.SortTrigger>
						</Table.ColumnHeaderCell>
					</Table.Column>
				</Table.Row>
			</Table.Header>
			<Table.Body>
				<Table.SectionRow id="team" onAction={onSection} data-testid="section">
					Design team, <span data-testid="address">Main street 12</span>
					<input data-testid="input" value="Note text" />
				</Table.SectionRow>
				<Table.Row id="ada"><Table.Cell>Ada Lovelace</Table.Cell></Table.Row>
			</Table.Body>
		</Table.Root>
		<Clock.Root value="10:30" granularity="minute" hourCycle={24} aria-label="Time">
			<Clock.WheelColumn type="hour" data-testid="wheel" style="height: 120px; width: 60px;" />
		</Clock.Root>
	{:else if group === 'menu'}
		<Menu.Root closeOnSelect={false}>
			<Menu.Trigger>Open menu</Menu.Trigger>
			<Menu.Content>
				<Menu.Item value="edit" data-testid="item">Edit the file</Menu.Item>
				<Menu.CheckboxItem data-testid="checkbox-item">Show the grid</Menu.CheckboxItem>
				<Menu.RadioGroup value="a">
					<Menu.RadioItem value="b" data-testid="radio-item">Sort by name</Menu.RadioItem>
				</Menu.RadioGroup>
				<Menu.SubmenuRoot>
					<Menu.SubmenuTrigger value="more" data-testid="submenu">More actions</Menu.SubmenuTrigger>
					<Menu.Content><Menu.Item value="archive">Archive</Menu.Item></Menu.Content>
				</Menu.SubmenuRoot>
			</Menu.Content>
		</Menu.Root>
	{:else}
		<style>
			@layer utilities {
				.keeps-text {
					-webkit-user-select: text;
					user-select: text;
				}
				.pans {
					touch-action: pan-x;
				}
			}
		</style>
		<p data-testid="text">Text next to the control</p>
		<Button.Root data-testid="selectable" class="keeps-text pans">Selectable label</Button.Root>
		<Collapsible.Root>
			<Collapsible.Trigger data-testid="mixed">
				Order number <span class="keeps-text" data-testid="mixed-text">AB1234</span>
			</Collapsible.Trigger>
		</Collapsible.Root>
		<Button.Root
			data-testid="stopped"
			onpointerup={(event) => event.stopPropagation()}
			onclick={(event) => event.stopPropagation()}
		>
			Stops the events
		</Button.Root>
	{/if}
</div>
