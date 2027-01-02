<script lang="ts" module>
	export type TrapLayer = 'menu' | 'popover' | 'card';
</script>

<script lang="ts">
	import { Dialog } from '../dialog/index.js';
	import { Menu } from '../menu/index.js';
	import { Popover } from '../popover/index.js';
	import { PreviewCard } from '../preview-card/index.js';

	// A layer with no focus trap of its own that opens from a dialog. It is in a portal.
	type Props = { layer: TrapLayer; isLast?: boolean };

	let { layer, isLast = false }: Props = $props();
</script>

<Dialog.Root defaultOpen>
	<Dialog.Portal>
		<Dialog.Content aria-label="Dialog">
			<button type="button">First</button>
			{#if layer === 'menu'}
				<Menu.Root>
					<Menu.Trigger>Trigger</Menu.Trigger>
					<Menu.Content><Menu.Item>One</Menu.Item><Menu.Item>Two</Menu.Item></Menu.Content>
				</Menu.Root>
			{:else if layer === 'popover'}
				<Popover.Root>
					<Popover.Trigger>Trigger</Popover.Trigger>
					<Popover.Content nonModal aria-label="Panel" tabindex={-1}>
						<p>Text</p>
						<button type="button">One</button>
						<button type="button">Two</button>
					</Popover.Content>
				</Popover.Root>
			{:else}
				<PreviewCard.Root delay={0}>
					<PreviewCard.Trigger href="#trigger">Trigger</PreviewCard.Trigger>
					<PreviewCard.Content>
						<button type="button">One</button>
						<button type="button">Two</button>
					</PreviewCard.Content>
				</PreviewCard.Root>
			{/if}
			{#if !isLast}<button type="button">After</button>{/if}
		</Dialog.Content>
	</Dialog.Portal>
</Dialog.Root>
