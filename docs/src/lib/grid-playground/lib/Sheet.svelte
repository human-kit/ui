<script lang="ts">
	import { Drawer } from '@human-kit/ui';
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';
	import { t } from './ui.svelte';

	let {
		open,
		onclose,
		title,
		children
	}: { open: boolean; onclose: () => void; title: string; children: Snippet } = $props();
</script>

<Drawer.Root side="bottom" {open} onOpenChange={(next) => !next && onclose()}>
	<Drawer.Portal>
		<Drawer.Overlay class="k-overlay" />
		<Drawer.Content class="k-sheet">
			<div class="flex items-center justify-between gap-3 border-b py-2 ps-4 pe-2">
				<Drawer.Title class="m-0 text-base font-semibold">{title}</Drawer.Title>
				<Drawer.Close class="k-btn k-btn-icon" aria-label={t('Cerrar', 'Close')}>
					<X class="size-4" />
				</Drawer.Close>
			</div>
			<Drawer.Body class="min-h-0 overflow-auto p-4">
				{@render children()}
			</Drawer.Body>
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
