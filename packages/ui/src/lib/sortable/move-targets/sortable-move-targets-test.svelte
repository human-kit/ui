<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import { Menu } from '../../menu/index.js';
	import { Sortable } from '../index.js';
	import type {
		SortableAccepts,
		SortableDragEndDetails,
		SortableMoveDetails,
		SortableOrientation
	} from '../root/context.js';

	type Entry = { id: string; label: string; type?: string; disabled?: boolean };

	type Props = {
		first?: Entry[];
		second?: Entry[];
		third?: Entry[];
		/** `menu` composes the targets with a `Menu`. `buttons` makes one button for each. */
		mode?: 'menu' | 'buttons';
		orientation?: SortableOrientation;
		dir?: 'ltr' | 'rtl';
		locale?: string;
		withHandle?: boolean;
		withLabels?: boolean;
		listPosition?: 'start' | 'end';
		secondAccepts?: SortableAccepts;
		secondMaxItems?: number;
		thirdDisabled?: boolean;
		disabled?: boolean;
		/** Adds a set of buttons outside the items, for this item. */
		externalItemId?: string;
		onMove?: (details: SortableMoveDetails) => void;
		onDragEnd?: (details: SortableDragEndDetails) => void;
	};

	let {
		first = $bindable([
			{ id: 'a', label: 'Apple' },
			{ id: 'b', label: 'Banana' },
			{ id: 'c', label: 'Cherry' }
		]),
		second = $bindable([{ id: 'x', label: 'Xigua' }]),
		third = $bindable([{ id: 'p', label: 'Pea' }]),
		mode = 'menu',
		orientation = 'vertical',
		dir = 'ltr',
		locale = 'en-US',
		withHandle = false,
		withLabels = true,
		listPosition,
		secondAccepts,
		secondMaxItems,
		thirdDisabled = false,
		disabled = false,
		externalItemId,
		onMove,
		onDragEnd
	}: Props = $props();

	const lists = $derived([
		{ id: 'first', label: 'Fruits', accepts: undefined, maxItems: undefined, disabled: false },
		{
			id: 'second',
			label: 'Basket',
			accepts: secondAccepts,
			maxItems: secondMaxItems,
			disabled: false
		},
		{
			id: 'third',
			label: 'Garden',
			accepts: undefined,
			maxItems: undefined,
			disabled: thirdDisabled
		}
	]);
	const itemStyle = $derived(
		`display: flex; gap: 4px; align-items: center; background: #eee; ${orientation === 'horizontal' ? 'width: 160px;' : ''}`
	);
</script>

{#snippet item(entry: Entry)}
	<Sortable.Item
		id={entry.id}
		type={entry.type}
		disabled={entry.disabled}
		label={withLabels ? entry.label : undefined}
		data-testid={`item-${entry.id}`}
		style={itemStyle}
	>
		{#if withHandle}
			<Sortable.Handle data-testid={`handle-${entry.id}`}>::</Sortable.Handle>
		{/if}
		<span>{entry.label}</span>
		<Sortable.MoveTargets {listPosition}>
			{#snippet children({ targets, triggerLabel })}
				{#if mode === 'menu'}
					<Menu.Root>
						<Menu.Trigger aria-label={triggerLabel} data-testid={`trigger-${entry.id}`}>
							...
						</Menu.Trigger>
						<Menu.Content data-testid={`menu-${entry.id}`}>
							{#each targets as target (target.key)}
								<Menu.Item
									disabled={target.disabled}
									onAction={target.move}
									data-testid={`target-${entry.id}-${target.key}`}
								>
									{target.label}
								</Menu.Item>
							{/each}
						</Menu.Content>
					</Menu.Root>
				{:else}
					<span role="group" aria-label={triggerLabel} data-testid={`targets-${entry.id}`}>
						{#each targets as target (target.key)}
							<button
								type="button"
								disabled={target.disabled}
								data-kind={target.kind}
								data-testid={`target-${entry.id}-${target.key}`}
								onclick={target.move}
							>
								{target.label}
							</button>
						{/each}
					</span>
				{/if}
			{/snippet}
		</Sortable.MoveTargets>
	</Sortable.Item>
{/snippet}

<LocaleProvider {locale}>
	<div {dir}>
		<Sortable.Root
			{disabled}
			{onMove}
			{onDragEnd}
			data-testid="root"
			style="display: flex; gap: 16px;"
		>
			<Sortable.List
				id="first"
				label={lists[0].label}
				bind:items={first}
				{orientation}
				data-testid="list-first"
				style={`display: flex; gap: 4px; flex-direction: ${orientation === 'horizontal' ? 'row' : 'column'};`}
			>
				{#each first as entry (entry.id)}
					{@render item(entry)}
				{/each}
			</Sortable.List>
			<Sortable.List
				id="second"
				label={lists[1].label}
				bind:items={second}
				accepts={lists[1].accepts}
				maxItems={lists[1].maxItems}
				data-testid="list-second"
				style="display: flex; flex-direction: column; gap: 4px; min-height: 40px;"
			>
				{#each second as entry (entry.id)}
					{@render item(entry)}
				{/each}
			</Sortable.List>
			<Sortable.List
				id="third"
				label={lists[2].label}
				bind:items={third}
				disabled={lists[2].disabled}
				data-testid="list-third"
				style="display: flex; flex-direction: column; gap: 4px; min-height: 40px;"
			>
				{#each third as entry (entry.id)}
					{@render item(entry)}
				{/each}
			</Sortable.List>
			{#if externalItemId}
				<Sortable.MoveTargets itemId={externalItemId}>
					{#snippet children({ targets, triggerLabel })}
						<div role="toolbar" aria-label={triggerLabel} data-testid="toolbar">
							{#each targets as target (target.key)}
								<button type="button" disabled={target.disabled} onclick={target.move}>
									{target.label}
								</button>
							{/each}
						</div>
					{/snippet}
				</Sortable.MoveTargets>
			{/if}
		</Sortable.Root>
	</div>
</LocaleProvider>
<output data-testid="order">
	{JSON.stringify({
		first: first.map((entry) => entry.id),
		second: second.map((entry) => entry.id),
		third: third.map((entry) => entry.id)
	})}
</output>
