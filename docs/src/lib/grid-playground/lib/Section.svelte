<script lang="ts">
	import { Button, Collapsible } from '@human-kit/ui';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import type { Snippet } from 'svelte';
	import CheckItem from './CheckItem.svelte';
	import { sections, type SectionId } from './checks';
	import { checksOf, progress } from './results.svelte';
	import { narrow, t, type Log } from './ui.svelte';

	let { id, log, children }: { id: SectionId; log: Log; children: Snippet } = $props();

	const index = $derived(sections.findIndex((section) => section.id === id));
	const checks = $derived(checksOf(id));
	const done = $derived(progress(checks));
	// A phone shows the grid first, and the list opens above it.
	let open = $state(!narrow.current);
</script>

<section class="flex min-w-0 flex-col gap-4" aria-labelledby="section-title">
	<header class="flex min-w-0 flex-col gap-3">
		<div class="min-w-0">
			<p class="k-sheet-label m-0">{String(index + 1).padStart(2, '0')}</p>
			<h2 id="section-title" class="m-0 text-2xl leading-tight font-semibold tracking-tight">
				<bdi>{t(sections[index].es, sections[index].en)}</bdi>
			</h2>
		</div>
		<Collapsible.Root bind:open class="min-w-0 border">
			<Collapsible.Trigger class="k-panel-trigger k-trigger group">
				<span class="k-sheet-label shrink-0">{t('Para probar', 'To try')}</span>
				<span class="text-muted-foreground min-w-0 flex-1 truncate text-xs">
					{done.ok + done.bad} / {done.total}{done.bad
						? ` · ${done.bad} ${t('fallan', 'fail')}`
						: ''}
				</span>
				<ChevronDown class="size-3.5 shrink-0 group-data-[state=open]:rotate-180" />
			</Collapsible.Trigger>
			<Collapsible.Panel>
				<ul class="k-checks max-h-52 overflow-auto border-t" tabindex="-1">
					{#each checks as check (check.id)}
						<CheckItem {check} />
					{/each}
				</ul>
			</Collapsible.Panel>
		</Collapsible.Root>
	</header>
	{@render children()}
	<Collapsible.Root class="min-w-0 border">
		<Collapsible.Trigger class="k-panel-trigger k-trigger group">
			<span class="k-sheet-label shrink-0">{t('Eventos', 'Events')}</span>
			<span class="text-muted-foreground min-w-0 flex-1 truncate text-xs">
				{log.entries[0]?.text ?? t('Todavía ninguno', 'None yet')}
			</span>
			<ChevronDown class="size-3.5 shrink-0 group-data-[state=open]:rotate-180" />
		</Collapsible.Trigger>
		<Collapsible.Panel>
			<div class="border-t px-3 py-2">
				<ol
					class="m-0 h-32 list-none overflow-auto p-0 font-mono text-[0.6875rem] leading-5"
					aria-label={t('Registro de eventos', 'Event log')}
				>
					{#each log.entries as entry (entry.id)}
						<li class="flex gap-2">
							<span class="text-muted-foreground shrink-0">{entry.time}</span>
							<span class="min-w-0 break-words">{entry.text}</span>
						</li>
					{/each}
				</ol>
				<Button.Root class="k-btn mt-2" disabled={!log.entries.length} onclick={() => log.clear()}>
					{t('Borrar', 'Clear')}
				</Button.Root>
			</div>
		</Collapsible.Panel>
	</Collapsible.Root>
</section>
