<script lang="ts">
	import { Button } from '@human-kit/ui';
	import CheckItem from './CheckItem.svelte';
	import { sections, type SectionId } from './checks';
	import { checksOf, clearResults, progress, report } from './results.svelte';
	import Seg from './Seg.svelte';
	import { t } from './ui.svelte';

	let { onopen }: { onopen: (id: SectionId) => void } = $props();

	let shown = $state<'all' | 'open' | 'bad'>('all');
	let copied = $state(false);
	let sure = $state(false);
	const total = $derived(progress(sections.flatMap(({ id }) => checksOf(id))));
	const groups = $derived(
		sections.map((section) => {
			const checks = checksOf(section.id);
			return { ...section, checks, done: progress(checks) };
		})
	);

	async function copy() {
		try {
			await navigator.clipboard.writeText(report());
		} catch {
			// Without the permission, the text is below to select.
		}
		copied = true;
	}
</script>

<section class="flex min-w-0 flex-col gap-5" aria-labelledby="section-title">
	<header>
		<h2 id="section-title" class="m-0 text-2xl leading-tight font-semibold tracking-tight">
			{t('Todo para probar', 'All to try')}
		</h2>
		<p class="k-note mt-1 mb-0">
			{t(
				'Cada línea dice qué hacer y qué tiene que pasar. Marcá si anda o si falla; queda guardado en este navegador.',
				'Each line says what to do and what must happen. Mark if it works or fails; this browser keeps it.'
			)}
		</p>
	</header>

	<div class="flex flex-col gap-2">
		<div
			class="bg-muted flex h-2 w-full"
			role="img"
			aria-label={`${total.ok} ${t('andan', 'work')}, ${total.bad} ${t('fallan', 'fail')}, ${total.total - total.ok - total.bad} ${t('sin probar', 'not tried')}`}
		>
			<span class="bg-foreground" style="width: {(total.ok / total.total) * 100}%"></span>
			<span class="bg-red-600" style="width: {(total.bad / total.total) * 100}%"></span>
		</div>
		<p class="k-note m-0">
			<strong class="text-foreground font-semibold">{total.ok}</strong>
			{t('andan', 'work')} ·
			<strong class="text-foreground font-semibold">{total.bad}</strong>
			{t('fallan', 'fail')} · {total.total - total.ok - total.bad}
			{t('sin probar', 'not tried')}
		</p>
	</div>

	<div class="k-bar k-wrap">
		<Seg
			label={t('Ver', 'Show')}
			value={shown}
			options={[
				{ id: 'all', name: t('Todo', 'All') },
				{ id: 'open', name: t('Sin probar', 'Not tried') },
				{ id: 'bad', name: t('Fallas', 'Failures') }
			]}
			onchange={(next) => (shown = next)}
		/>
		<Button.Root class="k-btn k-btn-primary" onclick={copy}>
			{t('Copiar resultado', 'Copy the result')}
		</Button.Root>
		<Button.Root
			class="k-btn"
			onclick={() => {
				if (sure) clearResults();
				sure = !sure;
			}}
			onblur={() => (sure = false)}
		>
			{sure
				? t('¿Borrar todo? Tocá de nuevo', 'Clear all? Press again')
				: t('Empezar de cero', 'Start again')}
		</Button.Root>
	</div>
	{#if copied}
		<div>
			<p class="k-note mt-0 mb-1" role="status">
				{t('Copiado. Es este texto:', 'Copied. This is the text:')}
			</p>
			<pre class="k-code">{report()}</pre>
		</div>
	{/if}

	{#each groups as group, index (group.id)}
		{@const checks = group.checks.filter((check) => {
			if (shown === 'all') return true;
			const { ok, bad } = progress([check]);
			return shown === 'bad' ? bad === 1 : ok + bad === 0;
		})}
		{#if checks.length}
			<div class="min-w-0 border">
				<div class="flex min-h-(--control) items-center gap-3 border-b ps-3">
					<h3 class="m-0 min-w-0 flex-1 truncate text-sm font-semibold">
						<span class="text-muted-foreground me-2 font-mono text-[0.6875rem] font-normal">
							{String(index + 1).padStart(2, '0')}
						</span><bdi>{t(group.es, group.en)}</bdi>
					</h3>
					<span class="k-note">{group.done.ok + group.done.bad} / {group.done.total}</span>
					<Button.Root class="k-btn border-0 border-s" onclick={() => onopen(group.id)}>
						{t('Abrir', 'Open')}
					</Button.Root>
				</div>
				<ul class="k-checks">
					{#each checks as check (check.id)}
						<CheckItem {check} />
					{/each}
				</ul>
			</div>
		{/if}
	{:else}
		<p class="k-note">{t('Nada por acá.', 'Nothing here.')}</p>
	{/each}
</section>
