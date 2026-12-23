<script lang="ts">
	import {
		ComboBox,
		DatePicker,
		DateRangePicker,
		Menu,
		Mention,
		Popover,
		PreviewCard,
		Select,
		TimePicker,
		Toast,
		Tooltip,
		type ToastManager
	} from '../index.js';

	// One panel of each component that uses the `floating` action, with the style of the test.
	type Props = {
		part: string;
		style?: string;
		toasts?: ToastManager;
	};

	let { part, style, toasts }: Props = $props();

	const panel = $derived({ style, 'data-testid': 'panel' });
</script>

<div style="padding: 60px 40px 400px">
	{#if part === 'Popover'}
		<Popover.Root defaultOpen>
			<Popover.Trigger>Open</Popover.Trigger>
			<Popover.Content {...panel}>Content</Popover.Content>
		</Popover.Root>
	{:else if part === 'Menu'}
		<Menu.Root defaultOpen>
			<Menu.Trigger>Open</Menu.Trigger>
			<Menu.Content {...panel}><Menu.Item>Copy</Menu.Item></Menu.Content>
		</Menu.Root>
	{:else if part === 'Tooltip'}
		<Tooltip.Root defaultOpen>
			<Tooltip.Trigger>Bold</Tooltip.Trigger>
			<Tooltip.Content placement="bottom" {...panel}>Bold text</Tooltip.Content>
		</Tooltip.Root>
	{:else if part === 'PreviewCard'}
		<PreviewCard.Root defaultOpen>
			<PreviewCard.Trigger href="#ada">Ada</PreviewCard.Trigger>
			<PreviewCard.Content {...panel}>Content</PreviewCard.Content>
		</PreviewCard.Root>
	{:else if part === 'Select'}
		<Select.Root defaultOpen>
			<Select.Trigger aria-label="Fruit"><Select.Value /></Select.Trigger>
			<Select.Popover {...panel}>
				<Select.List><Select.Item id="a">Apple</Select.Item></Select.List>
			</Select.Popover>
		</Select.Root>
	{:else if part === 'ComboBox'}
		<ComboBox.Root aria-label="Fruit">
			<ComboBox.Input />
			<ComboBox.Popover {...panel}>
				<ComboBox.List><ComboBox.Item id="a">Apple</ComboBox.Item></ComboBox.List>
			</ComboBox.Popover>
		</ComboBox.Root>
	{:else if part === 'DatePicker'}
		<DatePicker.Root defaultOpen>
			<DatePicker.Trigger>Open</DatePicker.Trigger>
			<DatePicker.Popover {...panel}>Content</DatePicker.Popover>
		</DatePicker.Root>
	{:else if part === 'DateRangePicker'}
		<DateRangePicker.Root defaultOpen>
			<DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
			<DateRangePicker.Popover {...panel}>Content</DateRangePicker.Popover>
		</DateRangePicker.Root>
	{:else if part === 'TimePicker'}
		<TimePicker.Root defaultOpen>
			<TimePicker.Trigger>Open</TimePicker.Trigger>
			<TimePicker.Popover {...panel}>Content</TimePicker.Popover>
		</TimePicker.Root>
	{:else if part === 'Mention'}
		<Mention.Root triggers={[{ char: '@', items: [{ id: 'ana', label: 'Ana' }] }]}>
			<Mention.Textarea aria-label="Message" />
			<Mention.Popup {...panel}>
				<Mention.List>
					{#snippet children(person)}
						<Mention.Item item={person}>{person.label}</Mention.Item>
					{/snippet}
				</Mention.List>
			</Mention.Popup>
		</Mention.Root>
	{:else if part === 'Toast' && toasts}
		<button type="button" data-testid="anchor">Copy</button>
		<Toast.Provider manager={toasts}>
			<Toast.Viewport>
				{#snippet children(toast)}
					<Toast.Positioner {toast} {...panel}>
						<Toast.Root {toast}><Toast.Title /></Toast.Root>
					</Toast.Positioner>
				{/snippet}
			</Toast.Viewport>
		</Toast.Provider>
	{/if}
</div>
