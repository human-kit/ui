<script lang="ts">
	import { Dialog } from '../dialog/index.js';
	import { Popover } from '../popover/index.js';
	import { ComboBox } from '../combobox/index.js';
	import { Select } from '../select/index.js';
	import { Autocomplete } from '../autocomplete/index.js';

	type Props = {
		kind: 'combobox' | 'multi-combobox' | 'select' | 'autocomplete';
		/** How the floating control is wrapped. */
		container: 'none' | 'dialog' | 'dialogs-3' | 'popover-nonmodal';
		disabled?: boolean;
		readonly?: boolean;
		/** No options at all. */
		empty?: boolean;
		/** Number of options; above 100 the list is virtualized where the component can. */
		count?: number;
		/** Hands `open` to the root, the way an app does to control it. */
		controlledOpen?: boolean;
		pending?: boolean;
	};

	let {
		kind,
		container,
		disabled = false,
		readonly = false,
		empty = false,
		count = 3,
		controlledOpen = false,
		pending = false
	}: Props = $props();

	const names = ['Argentina', 'Brazil', 'Canada', 'Chile', 'Colombia'];
	const items = $derived(
		empty
			? []
			: Array.from({ length: count }, (_, index) => ({
					id: index,
					name: index < names.length ? names[index] : `Country ${String(index).padStart(4, '0')}`
				}))
	);

	let picked = $state('');
	let open = $state(false);
	let selected = $state<string | number | null>(null);
	let selectedMany = $state<(string | number)[]>([]);
	let level2 = $state(false);
	let level3 = $state(false);
</script>

{#snippet control()}
	{#if kind === 'combobox'}
		<ComboBox.Root
			{items}
			{disabled}
			{readonly}
			{pending}
			trigger="press"
			bind:value={selected}
			onChange={(value) => (picked = String(value))}
			open={controlledOpen ? open : undefined}
			onOpenChange={(next) => (open = next)}
		>
			<ComboBox.Input aria-label="Country" />
			<ComboBox.Button data-testid="floating-trigger" aria-label="Show countries" />
			<ComboBox.Popover>
				<ComboBox.List
					{items}
					emptyPlaceholder="No countries found"
					virtualizer={count > 100 ? { overscan: 2 } : undefined}
					style="max-height: 200px; overflow-y: auto;"
				>
					{#snippet children(item: { id: number; name: string })}
						<ComboBox.Item id={item.id} textValue={item.name} style="height: 28px;">
							{item.name}
						</ComboBox.Item>
					{/snippet}
				</ComboBox.List>
			</ComboBox.Popover>
		</ComboBox.Root>
	{:else if kind === 'multi-combobox'}
		<ComboBox.Root
			{items}
			{disabled}
			{readonly}
			{pending}
			trigger="press"
			selectionMode="multiple"
			bind:value={selectedMany}
			onChange={(value) => (picked = Array.isArray(value) ? value.join(',') : String(value))}
		>
			<ComboBox.Input aria-label="Countries" />
			<ComboBox.Button data-testid="floating-trigger" aria-label="Show countries" />
			<ComboBox.Popover>
				<ComboBox.List {items} emptyPlaceholder="No countries found" style="max-height: 200px;">
					{#snippet children(item: { id: number; name: string })}
						<ComboBox.Item id={item.id} textValue={item.name}>{item.name}</ComboBox.Item>
					{/snippet}
				</ComboBox.List>
			</ComboBox.Popover>
		</ComboBox.Root>
	{:else if kind === 'select'}
		<Select.Root
			aria-label="Country"
			{disabled}
			{readonly}
			bind:value={selected}
			onChange={(value) => (picked = String(value))}
			open={controlledOpen ? open : undefined}
			onOpenChange={(next) => (open = next)}
		>
			<Select.Trigger data-testid="floating-trigger"><Select.Value /></Select.Trigger>
			<Select.Popover>
				<Select.List style="max-height: 200px; overflow-y: auto;">
					{#each items as item (item.id)}
						<Select.Item id={item.id}>{item.name}</Select.Item>
					{/each}
				</Select.List>
			</Select.Popover>
		</Select.Root>
	{:else}
		<Autocomplete.Root aria-label="Countries" {disabled} {readonly}>
			<Autocomplete.Input aria-label="Search countries" data-testid="floating-trigger" />
			<Autocomplete.Status />
			<Autocomplete.List
				onChange={(value) => (picked = Array.from(value).join(','))}
				style="max-height: 200px; overflow-y: auto;"
			>
				{#each items as item (item.id)}
					<Autocomplete.Item id={item.id} textValue={item.name}>{item.name}</Autocomplete.Item>
				{/each}
			</Autocomplete.List>
		</Autocomplete.Root>
	{/if}
	<output data-testid="picked">{picked}</output>
	<output data-testid="open">{String(open)}</output>
{/snippet}

{#if container === 'none'}
	{@render control()}
{:else if container === 'dialog'}
	<Dialog.Root>
		<Dialog.Trigger data-testid="container-trigger">Open container</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content data-testid="container">
				<Dialog.Title>Container</Dialog.Title>
				{@render control()}
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if container === 'dialogs-3'}
	<Dialog.Root>
		<Dialog.Trigger data-testid="container-trigger">Open container</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content data-testid="level-1">
				<Dialog.Title>One</Dialog.Title>
				<button type="button" data-testid="open-2" onclick={() => (level2 = true)}>Two</button>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
	<Dialog.Root open={level2} onOpenChange={(next) => (level2 = next)}>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content data-testid="level-2">
				<Dialog.Title>Two</Dialog.Title>
				<button type="button" data-testid="open-3" onclick={() => (level3 = true)}>Three</button>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
	<Dialog.Root open={level3} onOpenChange={(next) => (level3 = next)}>
		<Dialog.Portal>
			<Dialog.Overlay />
			<Dialog.Content data-testid="container">
				<Dialog.Title>Three</Dialog.Title>
				{@render control()}
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if container === 'popover-nonmodal'}
	<Popover.Root>
		<Popover.Trigger data-testid="container-trigger">Open container</Popover.Trigger>
		<Popover.Content nonModal data-testid="container" aria-label="Container">
			{@render control()}
		</Popover.Content>
	</Popover.Root>
{/if}
