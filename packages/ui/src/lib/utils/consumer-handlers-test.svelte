<script lang="ts">
	import { Menu } from '../menu/index.js';
	import { Table } from '../table/index.js';

	type Props = {
		part: 'Item' | 'CheckboxItem' | 'RadioItem' | 'Cell';
		/** The handlers of the consumer. */
		handlers: Record<string, (event: Event) => void>;
		disabled?: boolean;
	};

	let { part, handlers, disabled = false }: Props = $props();
</script>

{#if part === 'Cell'}
	<Table.Root aria-label="Files" selectionMode="multiple">
		<Table.Header>
			<Table.Row>
				<Table.Column id="name" rowHeader textValue="Name">
					<Table.ColumnHeaderCell>Name</Table.ColumnHeaderCell>
				</Table.Column>
			</Table.Row>
		</Table.Header>
		<Table.Body>
			{#each ['one', 'two'] as id (id)}
				<Table.Row {id}>
					<Table.Cell {...handlers}>
						{id}
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
{:else}
	<Menu.Root defaultOpen>
		<Menu.Trigger>Open</Menu.Trigger>
		<Menu.Content>
			{#if part === 'CheckboxItem'}
				<Menu.CheckboxItem value="a" {disabled} {...handlers}>A</Menu.CheckboxItem>
			{:else if part === 'RadioItem'}
				<Menu.RadioGroup value="b">
					<Menu.RadioItem value="a" {disabled} {...handlers}>A</Menu.RadioItem>
				</Menu.RadioGroup>
			{:else}
				<Menu.Item value="a" {disabled} {...handlers}>A</Menu.Item>
			{/if}
		</Menu.Content>
	</Menu.Root>
{/if}
