<script lang="ts">
	import { Portal } from '../../portal/index.js';
	import { Sortable } from '../index.js';
	import type { SortableDropAnimation } from '../types.js';
	import type {
		SortableAccepts,
		SortableAnnouncementDetails,
		SortableDragEndDetails,
		SortableDragStartDetails,
		SortableMoveDetails,
		SortableOrientation,
		SortableRootContext
	} from './context.js';

	type Entry = { id: string; label: string; type?: string; disabled?: boolean };

	type Props = {
		first?: Entry[];
		second?: Entry[];
		withSecond?: boolean;
		orientation?: SortableOrientation;
		secondOrientation?: SortableOrientation;
		withHandle?: boolean;
		withOverlay?: boolean;
		/** An overlay without `children`, which holds a copy of the item. */
		plainOverlay?: boolean;
		/** When the overlay is in the markup: all the time, or only for a part of the drag. */
		overlayWhen?: 'always' | 'pointer-drag' | 'target';
		/** The `style` of the overlay. */
		overlayStyle?: string;
		/** A new value puts a new overlay in place of the old one. */
		overlayKey?: number;
		/** Takes the second list out while it has no item. */
		hideEmptySecond?: boolean;
		withIndicator?: boolean;
		withButton?: boolean;
		/** Puts a link in each item of the first list. */
		withLink?: boolean;
		controlledItems?: boolean;
		disabled?: boolean;
		secondDisabled?: boolean;
		secondAccepts?: SortableAccepts;
		secondMaxItems?: number;
		touchDelay?: number;
		dragThreshold?: number;
		autoScroll?: boolean;
		haptics?: boolean;
		dropAnimation?: SortableDropAnimation;
		/** Puts the overlay in a `Portal`, composed inside the root. */
		overlayPortal?: boolean;
		/** Gives the page a transform, which moves a fixed element. */
		transformed?: boolean;
		/** Moves the items by `--sortable-shift`, as a consumer does. */
		shifted?: boolean;
		/** Moves the item of a drag by `--sortable-drag-x` and `--sortable-drag-y`. */
		follow?: boolean;
		scrollHeight?: number;
		dir?: 'ltr' | 'rtl';
		instructions?: string;
		getAnnouncement?: (details: SortableAnnouncementDetails) => string | null | undefined;
		onMove?: (details: SortableMoveDetails) => void;
		onDragStart?: (details: SortableDragStartDetails) => void;
		onDragEnd?: (details: SortableDragEndDetails) => void;
		onItemClick?: (id: string) => void;
		onContext?: (context: SortableRootContext) => void;
		/** Reads the context during the render, for the server tests. */
		probe?: (context: SortableRootContext) => unknown;
	};

	let {
		first = $bindable([
			{ id: 'a', label: 'Apple' },
			{ id: 'b', label: 'Banana' },
			{ id: 'c', label: 'Cherry' },
			{ id: 'd', label: 'Date' }
		]),
		second = $bindable([
			{ id: 'x', label: 'Xigua' },
			{ id: 'y', label: 'Yuzu' }
		]),
		withSecond = true,
		orientation = 'vertical',
		secondOrientation,
		withHandle = false,
		withOverlay = false,
		plainOverlay = false,
		overlayWhen = 'always',
		overlayKey = 0,
		overlayStyle,
		hideEmptySecond = false,
		withIndicator = true,
		withButton = false,
		withLink = false,
		controlledItems = false,
		disabled = false,
		secondDisabled = false,
		secondAccepts,
		secondMaxItems,
		touchDelay,
		dragThreshold,
		autoScroll,
		haptics = false,
		dropAnimation = false,
		overlayPortal = false,
		transformed = false,
		shifted = false,
		follow = false,
		scrollHeight,
		dir = 'ltr',
		instructions,
		getAnnouncement,
		onMove,
		onDragStart,
		onDragEnd,
		onItemClick,
		onContext,
		probe
	}: Props = $props();

	let context: SortableRootContext | undefined = $state();

	$effect(() => {
		if (context) onContext?.(context);
	});

	const horizontal = $derived(orientation === 'horizontal');
	const listStyle = $derived(
		`position: relative; display: flex; gap: 8px; padding: 8px; flex-direction: ${horizontal ? 'row' : 'column'};`
	);
	const itemStyle = $derived(
		`background: #eee; ${horizontal ? 'width: 80px; height: 40px; flex-shrink: 0;' : 'height: 40px;'}` +
			(shifted
				? ` translate: ${horizontal ? 'var(--sortable-shift, 0px) 0' : '0 var(--sortable-shift, 0px)'};`
				: '') +
			(follow
				? ' transform: translate(var(--sortable-drag-x, 0px), var(--sortable-drag-y, 0px));'
				: '')
	);
</script>

<div {dir} style={`font: 14px/1 sans-serif;${transformed ? ' transform: translateX(40px);' : ''}`}>
	<Sortable.Root
		bind:context
		data-testid="root"
		{controlledItems}
		{disabled}
		{touchDelay}
		{dragThreshold}
		{autoScroll}
		{haptics}
		{dropAnimation}
		{instructions}
		{getAnnouncement}
		{onMove}
		{onDragStart}
		{onDragEnd}
		style={`display: flex; gap: 24px; align-items: flex-start; flex-direction: ${horizontal ? 'column' : 'row'};`}
	>
		<div
			data-testid="scroller"
			style={scrollHeight
				? `height: ${scrollHeight}px; overflow-y: auto; width: 220px;`
				: horizontal
					? 'width: max-content;'
					: 'width: 220px;'}
		>
			<Sortable.List
				id="first"
				label="Fruits"
				bind:items={first}
				{orientation}
				data-testid="list-first"
				style={listStyle}
			>
				{#each first as entry (entry.id)}
					<Sortable.Item
						id={entry.id}
						type={entry.type}
						disabled={entry.disabled}
						label={withHandle ? entry.label : undefined}
						data-testid={`item-${entry.id}`}
						style={itemStyle}
						onclick={() => onItemClick?.(entry.id)}
					>
						{#if withHandle}
							<Sortable.Handle
								data-testid={`handle-${entry.id}`}
								style="display: inline-block; width: 16px; height: 16px; background: #999;"
							/>
						{/if}
						<span>{entry.label}</span>
						{#if withLink}
							<a data-testid={`link-${entry.id}`} href={`#open-${entry.id}`}>Open</a>
						{/if}
						{#if withButton}
							<button type="button" data-testid={`button-${entry.id}`}>Edit</button>
							<input aria-label={`Note for ${entry.label}`} data-testid={`input-${entry.id}`} />
						{/if}
					</Sortable.Item>
				{/each}
				{#if withIndicator}
					<Sortable.DropIndicator
						data-testid="indicator-first"
						style={horizontal ? 'width: 2px; background: blue;' : 'height: 2px; background: blue;'}
					/>
				{/if}
			</Sortable.List>
		</div>
		{#if withSecond && (!hideEmptySecond || second.length > 0)}
			<div style={horizontal ? 'width: max-content;' : 'width: 220px;'}>
				<h2 id="second-heading">Basket</h2>
				<Sortable.List
					id="second"
					aria-labelledby="second-heading"
					bind:items={second}
					orientation={secondOrientation ?? orientation}
					accepts={secondAccepts}
					maxItems={secondMaxItems}
					disabled={secondDisabled}
					data-testid="list-second"
					style={`${listStyle} min-height: 60px;`}
				>
					{#each second as entry (entry.id)}
						<Sortable.Item
							id={entry.id}
							type={entry.type}
							disabled={entry.disabled}
							label={withHandle ? entry.label : undefined}
							data-testid={`item-${entry.id}`}
							style={itemStyle}
						>
							{#if withHandle}
								<Sortable.Handle
									data-testid={`handle-${entry.id}`}
									style="display: inline-block; width: 16px; height: 16px; background: #999;"
								/>
							{/if}
							<span>{entry.label}</span>
						</Sortable.Item>
					{/each}
					{#if withIndicator}
						<Sortable.DropIndicator
							data-testid="indicator-second"
							style={horizontal
								? 'width: 2px; background: blue;'
								: 'height: 2px; background: blue;'}
						/>
					{/if}
				</Sortable.List>
			</div>
		{/if}
		{#if withOverlay && (overlayWhen === 'always' || (overlayWhen === 'pointer-drag' ? context?.isPointerDrag : context?.drag?.target))}
			{#snippet overlay()}
				{#if plainOverlay}
					<Sortable.Overlay data-testid="overlay" style={overlayStyle} />
				{:else}
					<Sortable.Overlay data-testid="overlay" style={overlayStyle}>
						{#snippet children({ itemId, canDrop })}
							<span data-testid="overlay-content" data-can-drop={canDrop}>{itemId}</span>
						{/snippet}
					</Sortable.Overlay>
				{/if}
			{/snippet}
			{#key overlayKey}
				{#if overlayPortal}
					<Portal>{@render overlay()}</Portal>
				{:else}
					{@render overlay()}
				{/if}
			{/key}
		{/if}
	</Sortable.Root>
	{#if probe && context}
		<output data-testid="probe">{JSON.stringify(probe(context))}</output>
	{/if}
	<!-- Far enough from the lists that an item dragged onto it covers none of them. -->
	<button type="button" data-testid="outside" style="margin-top: 48px;">Outside</button>
	<output data-testid="order">
		{JSON.stringify({
			first: first.map((entry) => entry.id),
			second: second.map((entry) => entry.id)
		})}
	</output>
</div>
