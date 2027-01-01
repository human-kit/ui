<!-- The components that keep a state which is not the value of a form, each with a spread. -->
<script lang="ts" module>
	export const STATES = [
		'Accordion',
		'AlertDialog',
		'Breadcrumbs',
		'Calendar',
		'CalendarView',
		'Carousel',
		'CarouselAutoplay',
		'Clock',
		'Collapsible',
		'CommandOpen',
		'CommandQuery',
		'Composer',
		'Dialog',
		'Drawer',
		'ListBox',
		'Menu',
		'MenuCheckbox',
		'MenuRadio',
		'NavigationMenu',
		'Popover',
		'PreviewCard',
		'Separator',
		'Stepper',
		'StepperCompleted',
		'Tabs',
		'TagsInput',
		'Toggle',
		'ToggleGroup',
		'Tree'
	] as const;
	export type StateName = (typeof STATES)[number];
</script>

<script lang="ts">
	import { Accordion } from '../accordion/index.js';
	import { AlertDialog } from '../alert-dialog/index.js';
	import { Breadcrumbs } from '../breadcrumbs/index.js';
	import { Calendar } from '../calendar/index.js';
	import { Carousel } from '../carousel/index.js';
	import { Clock } from '../clock/index.js';
	import { Collapsible } from '../collapsible/index.js';
	import { Command } from '../command/index.js';
	import { Composer } from '../composer/index.js';
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import { ListBox } from '../listbox/index.js';
	import { Menu } from '../menu/index.js';
	import { NavigationMenu } from '../navigation-menu/index.js';
	import { Popover } from '../popover/index.js';
	import { PreviewCard } from '../preview-card/index.js';
	import Separator from '../separator/index.js';
	import { Stepper } from '../stepper/index.js';
	import { Tabs } from '../tabs/index.js';
	import { TagsInput } from '../tags-input/index.js';
	import { Toggle } from '../toggle/index.js';
	import { ToggleGroup } from '../toggle-group/index.js';
	import { Tree } from '../tree/index.js';

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let { state, more = {} }: { state: StateName; more?: Record<string, any> } = $props();
	const names = ['one', 'two', 'three', 'four', 'five'];
</script>

{#if state === 'Accordion'}
	<Accordion.Root {...more}>
		{#each names.slice(0, 2) as name (name)}
			<Accordion.Item value={name}>
				<Accordion.Header><Accordion.Trigger>{name}</Accordion.Trigger></Accordion.Header>
				<Accordion.Panel>Panel {name}</Accordion.Panel>
			</Accordion.Item>
		{/each}
	</Accordion.Root>
{:else if state === 'AlertDialog'}
	<AlertDialog.Root {...more}>
		<AlertDialog.Trigger>one</AlertDialog.Trigger>
		<AlertDialog.Portal>
			<AlertDialog.Content aria-label="Layer">
				<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
			</AlertDialog.Content>
		</AlertDialog.Portal>
	</AlertDialog.Root>
{:else if state === 'Breadcrumbs'}
	<Breadcrumbs.Root maxItems={2} {...more}>
		<Breadcrumbs.List>
			{#each names as name, index (name)}
				<Breadcrumbs.Item>
					<Breadcrumbs.Link href="#{name}">{name}</Breadcrumbs.Link>
				</Breadcrumbs.Item>
				{#if index === 0}<Breadcrumbs.Ellipsis />{/if}
			{/each}
		</Breadcrumbs.List>
	</Breadcrumbs.Root>
{:else if state === 'Calendar'}
	<Calendar.Root {...more}>
		<Calendar.Grid>
			<Calendar.GridBody>
				{#snippet children(date)}<Calendar.BodyCell {date} />{/snippet}
			</Calendar.GridBody>
		</Calendar.Grid>
	</Calendar.Root>
{:else if state === 'CalendarView'}
	<Calendar.Root {...more}>
		<Calendar.ViewTrigger>one</Calendar.ViewTrigger>
		<Calendar.MonthGrid />
		<Calendar.YearGrid />
	</Calendar.Root>
{:else if state === 'Carousel'}
	<Carousel.Root aria-label="Names" style="width: 200px" {...more}>
		<Carousel.Viewport style="height: 40px">
			{#each names as name (name)}<Carousel.Item>{name}</Carousel.Item>{/each}
		</Carousel.Viewport>
		<Carousel.Next>Next</Carousel.Next>
		<Carousel.SlideTriggers tabs />
	</Carousel.Root>
{:else if state === 'CarouselAutoplay'}
	<Carousel.Root aria-label="Names" style="width: 200px">
		<Carousel.Autoplay interval={100_000} {...more}>Play</Carousel.Autoplay>
		<Carousel.Viewport style="height: 40px">
			{#each names as name (name)}<Carousel.Item>{name}</Carousel.Item>{/each}
		</Carousel.Viewport>
	</Carousel.Root>
{:else if state === 'Clock'}
	<Clock.Root hourCycle={24} {...more} />
{:else if state === 'Collapsible'}
	<Collapsible.Root {...more}>
		<Collapsible.Trigger>one</Collapsible.Trigger><Collapsible.Panel>Panel</Collapsible.Panel>
	</Collapsible.Root>
{:else if state === 'CommandOpen'}
	<Command.Root items={names.map((name) => ({ id: name, label: name }))} {...more}>
		<Command.Dialog>
			<Command.Trigger>one</Command.Trigger>
			<Command.Portal>
				<Command.Content aria-label="Layer"><Command.Input aria-label="Search" /></Command.Content>
			</Command.Portal>
		</Command.Dialog>
	</Command.Root>
{:else if state === 'CommandQuery'}
	<Command.Root items={names.map((name) => ({ id: name, label: name }))} {...more}>
		<Command.Input aria-label="Search" />
		<Command.List>
			{#snippet children(item)}<Command.Item {item}>{item.label}</Command.Item>{/snippet}
		</Command.List>
	</Command.Root>
{:else if state === 'Composer'}
	<Composer.Root {...more}><Composer.Content aria-label="Message" /></Composer.Root>
{:else if state === 'Dialog'}
	<Dialog.Root {...more}>
		<Dialog.Trigger>one</Dialog.Trigger>
		<Dialog.Portal><Dialog.Content aria-label="Layer">Panel</Dialog.Content></Dialog.Portal>
	</Dialog.Root>
{:else if state === 'Drawer'}
	<Drawer.Root {...more}>
		<Drawer.Trigger>one</Drawer.Trigger>
		<Drawer.Portal><Drawer.Content aria-label="Layer">Panel</Drawer.Content></Drawer.Portal>
	</Drawer.Root>
{:else if state === 'ListBox'}
	<ListBox.Root aria-label="Names" {...more}>
		{#each names as name (name)}<ListBox.Item id={name}>{name}</ListBox.Item>{/each}
	</ListBox.Root>
{:else if state === 'Menu'}
	<Menu.Root {...more}>
		<Menu.Trigger>one</Menu.Trigger>
		<Menu.Content aria-label="Layer"><Menu.Item>Item</Menu.Item></Menu.Content>
	</Menu.Root>
{:else if state === 'MenuCheckbox' || state === 'MenuRadio'}
	<Menu.Root open>
		<Menu.Trigger>Menu</Menu.Trigger>
		<Menu.Content aria-label="Layer">
			{#if state === 'MenuCheckbox'}
				<Menu.CheckboxItem closeOnSelect={false} {...more}>one</Menu.CheckboxItem>
			{:else}
				<Menu.RadioGroup {...more}>
					{#each names as name (name)}
						<Menu.RadioItem value={name} closeOnSelect={false}>{name}</Menu.RadioItem>
					{/each}
				</Menu.RadioGroup>
			{/if}
		</Menu.Content>
	</Menu.Root>
{:else if state === 'NavigationMenu'}
	<NavigationMenu.Root aria-label="Names" {...more}>
		<NavigationMenu.List>
			<NavigationMenu.Item value="one">
				<NavigationMenu.Trigger>one</NavigationMenu.Trigger>
				<NavigationMenu.Content>Panel</NavigationMenu.Content>
			</NavigationMenu.Item>
		</NavigationMenu.List>
	</NavigationMenu.Root>
{:else if state === 'Popover'}
	<Popover.Root {...more}>
		<Popover.Trigger>one</Popover.Trigger>
		<Popover.Content aria-label="Layer">Panel</Popover.Content>
	</Popover.Root>
{:else if state === 'PreviewCard'}
	<PreviewCard.Root delay={0} {...more}>
		<!-- Not under the pointer of the test before this one. -->
		<PreviewCard.Trigger href="#one" style="position: fixed; inset: auto 0 0 auto">
			one
		</PreviewCard.Trigger>
		<PreviewCard.Content>Panel</PreviewCard.Content>
	</PreviewCard.Root>
{:else if state === 'Separator'}
	<Separator orientation="vertical" aria-label="Width" min={0} max={100} {...more} />
{:else if state === 'Stepper'}
	<Stepper.Root linear={false} {...more}>
		{#snippet children({ value })}
			<div role="progressbar" aria-valuetext={String(value)}></div>
			<Stepper.List aria-label="Names">
				{#each names as name (name)}
					<Stepper.Item value={name}><Stepper.Trigger>{name}</Stepper.Trigger></Stepper.Item>
				{/each}
			</Stepper.List>
			<Stepper.Next>Next</Stepper.Next>
		{/snippet}
	</Stepper.Root>
{:else if state === 'StepperCompleted'}
	<Stepper.Root linear={false} {...more}>
		{#snippet children({ progress })}
			<div role="progressbar" aria-valuetext={String(progress)}></div>
			<Stepper.List aria-label="Names">
				{#each names as name (name)}
					<Stepper.Item value={name}><Stepper.Trigger>{name}</Stepper.Trigger></Stepper.Item>
				{/each}
			</Stepper.List>
			<Stepper.Next>Next</Stepper.Next>
		{/snippet}
	</Stepper.Root>
{:else if state === 'Tabs'}
	<Tabs.Root {...more}>
		<Tabs.List aria-label="Names">
			{#each names as name (name)}<Tabs.Tab value={name}>{name}</Tabs.Tab>{/each}
		</Tabs.List>
		{#each names as name (name)}<Tabs.Panel value={name}>Panel {name}</Tabs.Panel>{/each}
	</Tabs.Root>
{:else if state === 'TagsInput'}
	<TagsInput.Root {...more}>
		<TagsInput.Label>Names</TagsInput.Label>
		<TagsInput.Control>
			<TagsInput.Tags>
				{#snippet children({ item })}
					<TagsInput.Tag>{item.label}<TagsInput.TagRemove>x</TagsInput.TagRemove></TagsInput.Tag>
				{/snippet}
			</TagsInput.Tags>
			<TagsInput.Input />
		</TagsInput.Control>
	</TagsInput.Root>
{:else if state === 'Toggle'}
	<Toggle.Root {...more}>one</Toggle.Root>
{:else if state === 'ToggleGroup'}
	<ToggleGroup.Root aria-label="Names" {...more}>
		{#each names as name (name)}<ToggleGroup.Item value={name}>{name}</ToggleGroup.Item>{/each}
	</ToggleGroup.Root>
{:else if state === 'Tree'}
	<Tree.Root aria-label="Names" selectionMode="single" {...more}>
		{#each names.slice(0, 2) as name (name)}
			<Tree.Item id={name} textValue={name}><Tree.ItemContent>{name}</Tree.ItemContent></Tree.Item>
		{/each}
	</Tree.Root>
{/if}
