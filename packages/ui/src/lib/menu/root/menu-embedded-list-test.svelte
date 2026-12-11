<script lang="ts">
	import { Menu } from '../index.js';
	import { Autocomplete } from '../../autocomplete/index.js';
	import { ListBox } from '../../listbox/index.js';
	import { Select } from '../../select/index.js';
	import { Popover } from '../../popover/index.js';

	// A menu that holds a list instead of menu items: a searchable "switch bank" submenu, the same
	// list in the root panel, a plain ListBox in a submenu, a Select field in a submenu, and the
	// same Autocomplete in a Popover.
	type Props = {
		/** Where the list goes. */
		layout?: 'submenu' | 'root' | 'listbox' | 'select' | 'popover';
		/** The `closeOnSelect` of the list. */
		closeOnSelect?: boolean;
		selectionMode?: 'single' | 'multiple';
		onChange?: (value: (string | number)[]) => void;
	};

	let { layout = 'submenu', closeOnSelect, selectionMode = 'single', onChange }: Props = $props();

	const banks = Array.from({ length: 24 }, (_, index) => ({
		id: `bank-${index + 1}`,
		name: index === 6 ? 'Prudential' : index === 7 ? 'Prosperity' : `Bank ${index + 1}`
	}));

	let value = $state<(string | number)[]>(['bank-1']);

	function handleChange(next: Set<string | number>) {
		value = Array.from(next);
		onChange?.(value);
	}
</script>

{#snippet bankList()}
	<Autocomplete.Root aria-label="Banks">
		<Autocomplete.Input aria-label="Search banks" placeholder="Search" />
		<Autocomplete.List {selectionMode} {value} {closeOnSelect} onChange={handleChange}>
			{#each banks as bank (bank.id)}
				<Autocomplete.Item id={bank.id} textValue={bank.name}>
					{bank.name}
					<Autocomplete.ItemIndicator />
				</Autocomplete.Item>
			{/each}
			<Autocomplete.Empty>No banks</Autocomplete.Empty>
		</Autocomplete.List>
	</Autocomplete.Root>
{/snippet}

{#if layout === 'popover'}
	<Popover.Root>
		<Popover.Trigger>Open Popover</Popover.Trigger>
		<Popover.Content aria-label="Switch bank">
			{@render bankList()}
		</Popover.Content>
	</Popover.Root>
{:else}
	<Menu.Root>
		<Menu.Trigger>Open Menu</Menu.Trigger>
		<Menu.Content aria-label="Account">
			{#if layout === 'root'}
				{@render bankList()}
			{:else}
				<Menu.Item>Profile</Menu.Item>
				<Menu.SubmenuRoot>
					<Menu.SubmenuTrigger>Switch bank</Menu.SubmenuTrigger>
					<Menu.Content aria-label="Switch bank">
						{#if layout === 'listbox'}
							<ListBox.Root
								aria-label="Banks"
								{selectionMode}
								{value}
								{closeOnSelect}
								onChange={handleChange}
							>
								{#each banks.slice(0, 4) as bank (bank.id)}
									<ListBox.Item id={bank.id} textValue={bank.name}>{bank.name}</ListBox.Item>
								{/each}
							</ListBox.Root>
						{:else if layout === 'select'}
							<Select.Root aria-label="Bank" defaultValue="bank-1">
								<Select.Trigger>
									<Select.Value />
								</Select.Trigger>
								<Select.Popover>
									<Select.List>
										{#each banks.slice(0, 4) as bank (bank.id)}
											<Select.Item id={bank.id}>{bank.name}</Select.Item>
										{/each}
									</Select.List>
								</Select.Popover>
							</Select.Root>
						{:else}
							{@render bankList()}
						{/if}
					</Menu.Content>
				</Menu.SubmenuRoot>
				<Menu.Item>Sign out</Menu.Item>
			{/if}
		</Menu.Content>
	</Menu.Root>
{/if}

<output data-testid="value">{value.join(',')}</output>
