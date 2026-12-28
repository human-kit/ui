<script lang="ts">
	import { Button, ComboBox, Rating, Slider, Switch } from '@human-kit/ui';
	import { DatePicker } from '@human-kit/ui/datepicker';
	import { defineColumns, Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { ranges } from '@human-kit/ui/grid/range';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Star from '@lucide/svelte/icons/star';
	import {
		customers,
		makeOrders,
		money,
		percent,
		priorities,
		priorityName,
		retotal,
		shortDate,
		statuses,
		statusName,
		whole
	} from '../lib/data';
	import Section from '../lib/Section.svelte';
	import Seg from '../lib/Seg.svelte';
	import Sw from '../lib/Sw.svelte';
	import { createLog, rowHeight, t } from '../lib/ui.svelte';

	const log = createLog();
	let orders = $state.raw(
		makeOrders(60).map((order, i) => ({
			...order,
			tags: [['frágil'], ['regalo', 'urgente'], [], ['frío']][i % 4]
		}))
	);
	const places = [...new Set(customers.map((client) => client.city))];
	let mode = $state<'cell' | 'row' | 'batch'>('cell');
	let fail = $state(false);
	let waiting = $state(0);
	const grid = gridFor(() => orders, { editing, ranges });
	const clients = customers.map((client) => ({ id: client.customer, name: client.customer }));

	let columns = $derived(
		defineColumns(
			() => orders,
			[
				{ accessorKey: 'id', header: t('Pedido', 'Order'), defaultWidth: 90, resizable: true },
				{
					accessorKey: 'customer',
					header: t('Cliente (ComboBox)', 'Customer (ComboBox)'),
					rowHeader: true,
					defaultWidth: 200,
					resizable: true,
					edit: { required: true }
				},
				{
					accessorKey: 'product',
					header: t('Producto (texto)', 'Product (text)'),
					defaultWidth: 190,
					resizable: true,
					edit: {
						required: true,
						validate: async (value) => {
							await new Promise((resolve) => setTimeout(resolve, 400));
							return value.length >= 4 || t('Al menos 4 letras.', 'At least 4 letters.');
						}
					}
				},
				{
					accessorKey: 'city',
					header: t('Ciudad (con búsqueda)', 'City (with search)'),
					defaultWidth: 190,
					resizable: true,
					edit: { options: places, search: true }
				},
				{
					accessorKey: 'tags',
					header: t('Etiquetas (varias)', 'Tags (several)'),
					defaultWidth: 190,
					resizable: true,
					format: (value) => value.join(', '),
					edit: { options: ['frágil', 'regalo', 'urgente', 'frío'], multiple: true }
				},
				{
					accessorKey: 'units',
					header: t('Unidades', 'Units'),
					align: 'right',
					defaultWidth: 110,
					resizable: true,
					format: (value) => whole(value),
					edit: {
						min: 1,
						max: 500,
						validate: (value) =>
							Number.isInteger(value) || t('Usá un número entero.', 'Use a whole number.')
					}
				},
				{
					accessorKey: 'discount',
					header: t('Desc. (Slider)', 'Disc. (Slider)'),
					align: 'right',
					defaultWidth: 150,
					resizable: true,
					format: (value) => percent(value),
					edit: true
				},
				{
					accessorKey: 'total',
					header: 'Total',
					align: 'right',
					defaultWidth: 130,
					resizable: true,
					format: (value) => money(value)
				},
				{
					accessorKey: 'date',
					header: t('Fecha (DatePicker)', 'Date (DatePicker)'),
					defaultWidth: 180,
					resizable: true,
					format: (value) => shortDate(value),
					edit: { type: 'date' }
				},
				{
					accessorKey: 'status',
					header: t('Estado (lista)', 'Status (list)'),
					defaultWidth: 140,
					resizable: true,
					format: (value) => statusName(value),
					edit: { options: statuses.map((value) => ({ value, label: statusName(value) })) }
				},
				{
					accessorKey: 'priority',
					header: t('Prioridad', 'Priority'),
					defaultWidth: 130,
					resizable: true,
					format: (value) => priorityName(value),
					edit: { options: priorities.map((value) => ({ value, label: priorityName(value) })) }
				},
				{
					accessorKey: 'rating',
					header: t('Puntaje (Rating)', 'Score (Rating)'),
					defaultWidth: 170,
					resizable: true,
					edit: true
				},
				{
					accessorKey: 'paid',
					header: t('Cobrado (Switch)', 'Paid (Switch)'),
					defaultWidth: 160,
					resizable: true,
					edit: true
				},
				{
					accessorKey: 'urgent',
					header: t('Urgente', 'Urgent'),
					defaultWidth: 100,
					resizable: true,
					edit: true
				},
				{
					accessorKey: 'notes',
					header: t('Notas (multilínea)', 'Notes (multiline)'),
					defaultWidth: 260,
					resizable: true,
					edit: { multiline: true }
				}
			]
		)
	);
</script>

<Section id="edit" {log}>
	<div class="k-bar">
		<Seg
			label={t('Guardar', 'Save')}
			value={mode}
			options={[
				{ id: 'cell', name: t('Por celda', 'Each cell') },
				{ id: 'row', name: t('Por fila', 'Each row') },
				{ id: 'batch', name: t('En lote', 'Batch') }
			]}
			onchange={(next) => {
				grid.edit.discard();
				waiting = 0;
				mode = next;
			}}
		/>
		<div class="flex gap-1">
			<Button.Root
				class="k-btn"
				disabled={!grid.edit.canUndo}
				focusableWhenDisabled
				onclick={() => grid.edit.undo()}
			>
				{t('Deshacer', 'Undo')}
			</Button.Root>
			<Button.Root
				class="k-btn"
				disabled={!grid.edit.canRedo}
				focusableWhenDisabled
				onclick={() => grid.edit.redo()}
			>
				{t('Rehacer', 'Redo')}
			</Button.Root>
		</div>
		{#if mode === 'batch'}
			<div class="flex items-center gap-1">
				<Button.Root
					class="k-btn k-btn-primary"
					disabled={!waiting}
					focusableWhenDisabled
					onclick={async () => {
						await grid.edit.apply();
						waiting = 0;
					}}
				>
					{t('Guardar cambios', 'Save changes')}
				</Button.Root>
				<Button.Root
					class="k-btn"
					disabled={!waiting}
					focusableWhenDisabled
					onclick={() => {
						grid.edit.discard();
						waiting = 0;
					}}
				>
					{t('Descartar', 'Discard')}
				</Button.Root>
				<span class="k-note w-20" role="status"
					>{waiting ? `${waiting} ${t('filas', 'rows')}` : ''}</span
				>
			</div>
		{/if}
		<Sw
			label={t('Falla el guardado', 'Saving fails')}
			checked={fail}
			onchange={(next) => (fail = next)}
		/>
	</div>

	<Grid
		{grid}
		{columns}
		aria-label={t('Pedidos para editar', 'Orders to edit')}
		class="demo-grid"
		style="height: min(30rem, 70dvh)"
		rowHeight={rowHeight()}
		editMode={mode}
		onStage={(edits) => {
			waiting = edits.length;
			log.add(`onStage: ${edits.length}`);
		}}
		onEdit={async (edits) => {
			log.add(
				`onEdit: ${edits.map((edit) => `${edit.key} ${JSON.stringify(edit.changes)}`).join(' · ')}`
			);
			await new Promise((resolve) => setTimeout(resolve, 500));
			if (fail) {
				log.add(t('El servidor rechazó el cambio.', 'The server refused the change.'));
				throw new Error(t('No se pudo guardar.', 'Not saved.'));
			}
			orders = retotal(applyEdits(orders, edits), edits);
		}}
	>
		{#snippet cell_rating({ value })}
			<span class="flex h-full items-center gap-0.5" aria-hidden="true">
				{#each { length: 5 } as _, index (index)}
					<Star
						class="size-3.5 {index < value
							? 'fill-amber-400 text-amber-400'
							: 'text-neutral-300 dark:text-neutral-600'}"
					/>
				{/each}
			</span>
			<span class="sr-only">{value} / 5</span>
		{/snippet}
		{#snippet edit_rating({ value, set })}
			<Rating.Root
				{value}
				onChange={(next) => set(next)}
				allowClear={false}
				aria-label={t('Puntaje', 'Score')}
				class="flex size-full items-center gap-0.5"
			>
				{#each { length: 5 } as _, index (index)}
					<Rating.Item class="k-trigger group flex h-full cursor-pointer items-center">
						<Star
							class="size-3.5 text-neutral-300 group-data-highlighted:fill-amber-400 group-data-highlighted:text-amber-400 dark:text-neutral-600"
						/>
					</Rating.Item>
				{/each}
			</Rating.Root>
		{/snippet}
		{#snippet edit_customer({ value, set, commit })}
			<!-- The cell gives the padding. The root takes it back: the list opens at the edges of the cell. -->
			<ComboBox.Root
				class="-mx-2 block h-full w-[calc(100%+1rem)]"
				{value}
				items={clients}
				defaultInputValue={value}
				open
				autoHighlight
				aria-label={t('Cliente', 'Customer')}
				onChange={(next) => {
					if (typeof next !== 'string') return;
					set(next);
					commit();
				}}
			>
				<div class="flex h-full items-center">
					<ComboBox.Input class="k-bare h-full px-2" />
					<ComboBox.Trigger class="flex size-6 shrink-0 items-center justify-center">
						<ChevronDown class="size-3.5" />
					</ComboBox.Trigger>
				</div>
				<ComboBox.Popover class="k-popup w-50">
					<ComboBox.List>
						{#each clients as client (client.id)}
							<ComboBox.Item id={client.id} textValue={client.name} class="k-item">
								{client.name}
								<Check class="k-check size-3.5" />
							</ComboBox.Item>
						{/each}
						<ComboBox.Empty class="k-item">{t('Sin resultados', 'No results')}</ComboBox.Empty>
					</ComboBox.List>
				</ComboBox.Popover>
			</ComboBox.Root>
		{/snippet}
		{#snippet edit_discount({ value, set })}
			<Slider.Root
				{value}
				max={30}
				step={5}
				aria-label={t('Descuento', 'Discount')}
				class="flex size-full items-center gap-2"
				onChange={(next) => set(Number(next))}
			>
				<Slider.Track class="bg-border relative mx-2 h-1.5 min-w-0 flex-1 cursor-pointer">
					<Slider.Fill class="bg-foreground h-full" />
					<Slider.Thumb
						class="border-foreground bg-background z-1 size-4 rounded-full border-2 outline-none data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2"
					/>
				</Slider.Track>
				<span class="w-8 text-end tabular-nums">{value}%</span>
			</Slider.Root>
		{/snippet}
		{#snippet edit_paid({ value, set, commit })}
			<div class="flex size-full items-center">
				<Switch.Root
					checked={value}
					aria-label={t('Cobrado', 'Paid')}
					class="k-switch"
					onCheckedChange={(next) => {
						set(next);
						commit();
					}}
				>
					<Switch.Thumb class="k-thumb" />
				</Switch.Root>
			</div>
		{/snippet}
		{#snippet edit_date({ value, set, commit })}
			<DatePicker.Root
				{value}
				defaultOpen
				aria-label={t('Fecha', 'Date')}
				onChange={(next) => typeof next === 'string' && set(next)}
				onOpenChange={(_, details) => {
					// A day of the calendar is the choice: save it.
					if (details.reason === 'close-press') commit();
				}}
				class="-mx-2 block h-full w-[calc(100%+1rem)]"
			>
				<div class="flex size-full items-center gap-1">
					<DatePicker.Input class="flex h-full min-w-0 flex-1 items-center ps-2">
						{#snippet children(segment)}
							<!-- Two digits for the day and the month, as the cells. -->
							<DatePicker.Segment
								segment={segment.type === 'literal' || segment.isPlaceholder
									? segment
									: { ...segment, text: segment.text.padStart(2, '0') }}
								class="data-focused:bg-foreground data-focused:text-background inline px-0.5 caret-transparent outline-hidden"
							/>
						{/snippet}
					</DatePicker.Input>
					<DatePicker.Trigger class="k-trigger flex size-7 shrink-0 items-center justify-center">
						<CalendarIcon class="size-3.5" />
					</DatePicker.Trigger>
				</div>
				<DatePicker.Popover class="k-popup max-h-none p-0" placement="bottom-start">
					<DatePicker.Calendar class="w-[17rem] pointer-coarse:w-[20.5rem]">
						<div class="flex items-center justify-between gap-2 p-1">
							<DatePicker.TriggerPrevious class="k-btn k-btn-icon border-0">
								<ChevronLeft class="size-4 rtl:rotate-180" />
							</DatePicker.TriggerPrevious>
							<DatePicker.Heading class="text-center text-sm font-medium" />
							<DatePicker.TriggerNext class="k-btn k-btn-icon border-0">
								<ChevronRight class="size-4 rtl:rotate-180" />
							</DatePicker.TriggerNext>
						</div>
						<DatePicker.Grid class="px-1 pb-1 [&_table]:w-full [&_table]:table-fixed">
							<DatePicker.GridHeader>
								{#snippet children(label: string)}
									<DatePicker.HeaderCell class="text-muted-foreground h-8 text-center text-xs">
										{label}
									</DatePicker.HeaderCell>
								{/snippet}
							</DatePicker.GridHeader>
							<DatePicker.GridBody>
								{#snippet children(date: string)}
									<DatePicker.BodyCell
										{date}
										class="hover:bg-accent data-focus-visible:outline-foreground data-[selected=true]:bg-foreground data-[selected=true]:text-background flex h-8 w-full items-center justify-center text-sm outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-today:underline data-[disabled=true]:opacity-40 data-[unavailable=true]:opacity-40 pointer-coarse:h-11"
									/>
								{/snippet}
							</DatePicker.GridBody>
						</DatePicker.Grid>
					</DatePicker.Calendar>
				</DatePicker.Popover>
			</DatePicker.Root>
		{/snippet}
	</Grid>
</Section>
