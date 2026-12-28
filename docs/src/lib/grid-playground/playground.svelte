<script lang="ts">
	import { Button, LocaleProvider } from '@human-kit/ui';
	import Menu from '@lucide/svelte/icons/menu';
	import Settings from '@lucide/svelte/icons/settings-2';
	import './playground.css';
	import type { Component } from 'svelte';
	import { sections, type SectionId } from './lib/checks';
	import Overview from './lib/Overview.svelte';
	import { checksOf, progress } from './lib/results.svelte';
	import Seg from './lib/Seg.svelte';
	import Sheet from './lib/Sheet.svelte';
	import { locale, narrow, prefs, savePrefs, t } from './lib/ui.svelte';

	// Each section is a chunk of its own: the browser reads it when the section opens.
	const files = import.meta.glob<{ default: Component }>('./sections/*.svelte');

	/** The list of all, and then each section. */
	type PageId = 'list' | SectionId;
	const pages: readonly PageId[] = ['list', ...sections.map((section) => section.id)];
	const nameOf = (id: PageId) => {
		const section = sections.find((each) => each.id === id);
		return section ? t(section.es, section.en) : t('Lista para probar', 'All to try');
	};

	const KEY = 'hk-kitchen-section';
	const first = (): PageId => {
		try {
			const saved = localStorage.getItem(KEY);
			return pages.find((id) => id === saved) ?? 'list';
		} catch {
			return 'list';
		}
	};
	let current = $state(first());
	let menuOpen = $state(false);
	let settingsOpen = $state(false);

	let index = $derived(pages.indexOf(current));
	let loading = $derived(files[`./sections/${current}.svelte`]?.());

	const go = (id: PageId) => {
		current = id;
		menuOpen = false;
		scrollTo(0, 0);
		try {
			localStorage.setItem(KEY, id);
		} catch {
			// The frame of the page can refuse the storage.
		}
	};

	$effect(() => {
		const dark = matchMedia('(prefers-color-scheme: dark)');
		const theme = prefs.theme;
		const page = document.documentElement;
		// A host page can set its own theme in `data-theme`. Then "system" is that theme.
		const system = () => (page.dataset.theme ? page.dataset.theme === 'dark' : dark.matches);
		const apply = () =>
			page.classList.toggle('dark', theme === 'dark' || (theme === 'system' && system()));
		const watch = new MutationObserver(apply);
		watch.observe(page, { attributeFilter: ['data-theme'] });
		apply();
		dark.addEventListener('change', apply);
		return () => {
			watch.disconnect();
			dark.removeEventListener('change', apply);
		};
	});
	$effect(() => {
		document.documentElement.dir = prefs.dir;
		document.documentElement.lang = prefs.lang;
		savePrefs();
	});
</script>

{#snippet menu()}
	<nav aria-label={t('Secciones', 'Sections')}>
		<ol class="m-0 flex list-none flex-col p-0">
			{#each pages as id, i (id)}
				{@const done = id === 'list' ? undefined : progress(checksOf(id))}
				<li>
					<Button.Root
						class="k-nav flex min-h-(--control) w-full cursor-pointer items-center gap-3 border-0 px-3 text-start text-[0.8125rem] {id ===
						current
							? 'bg-primary text-primary-foreground'
							: 'text-foreground hover:bg-accent bg-transparent'}"
						aria-current={id === current ? 'page' : undefined}
						onclick={() => go(id)}
					>
						<span class="w-5 shrink-0 font-mono text-[0.6875rem] opacity-60">
							{i ? String(i).padStart(2, '0') : '✓'}
						</span>
						<bdi class="min-w-0 flex-1 truncate">{nameOf(id)}</bdi>
						{#if done?.bad}
							<span class="font-mono text-[0.6875rem] font-semibold">✗{done.bad}</span>
						{:else if done && done.ok === done.total}
							<span class="font-mono text-[0.6875rem] opacity-60">✓</span>
						{/if}
					</Button.Root>
				</li>
			{/each}
		</ol>
	</nav>
{/snippet}

{#snippet settings()}
	<Seg
		label={t('Idioma', 'Language')}
		value={prefs.lang}
		options={[
			{ id: 'es', name: 'ES' },
			{ id: 'en', name: 'EN' }
		]}
		onchange={(next) => (prefs.lang = next)}
	/>
	<Seg
		label={t('Tema', 'Theme')}
		value={prefs.theme}
		options={[
			{ id: 'system', name: t('Sistema', 'System') },
			{ id: 'light', name: t('Claro', 'Light') },
			{ id: 'dark', name: t('Oscuro', 'Dark') }
		]}
		onchange={(next) => (prefs.theme = next)}
	/>
	<Seg
		label={t('Densidad', 'Density')}
		value={prefs.density}
		options={[
			{ id: 'compact', name: t('Compacta', 'Compact') },
			{ id: 'normal', name: 'Normal' },
			{ id: 'roomy', name: t('Amplia', 'Roomy') }
		]}
		onchange={(next) => (prefs.density = next)}
	/>
	<Seg
		label={t('Dirección', 'Direction')}
		value={prefs.dir}
		options={[
			{ id: 'ltr', name: 'LTR' },
			{ id: 'rtl', name: 'RTL' }
		]}
		onchange={(next) => (prefs.dir = next)}
	/>
{/snippet}

<LocaleProvider locale={locale()}>
	<div class="grid-playground bg-background text-foreground min-h-dvh text-sm">
		<header
			class="bg-background sticky top-0 z-30 flex min-h-14 items-center gap-3 border-b px-3 min-[900px]:px-5"
		>
			{#if narrow.current}
				<Button.Root
					class="k-btn k-btn-icon"
					aria-label={t('Abrir el menú de secciones', 'Open the menu of sections')}
					onclick={() => (menuOpen = true)}
				>
					<Menu class="size-4" />
				</Button.Root>
			{/if}
			<h1 class="m-0 min-w-0 truncate text-base font-semibold">
				Grid <span class="text-muted-foreground font-normal">· hk ui</span>
			</h1>
			<div class="ms-auto flex items-center gap-4">
				{#if narrow.current}
					<Button.Root class="k-btn" onclick={() => (settingsOpen = true)}>
						<Settings class="size-4" />
						{t('Ajustes', 'Settings')}
					</Button.Root>
				{:else}
					{@render settings()}
				{/if}
			</div>
		</header>

		<div class="flex min-w-0 items-start">
			{#if !narrow.current}
				<div class="w-56 shrink-0 self-stretch border-e">
					<aside class="sticky top-14 max-h-[calc(100dvh-3.5rem)] overflow-auto p-2">
						{@render menu()}
					</aside>
				</div>
			{/if}
			<main class="min-w-0 flex-1 px-3 py-5 min-[900px]:px-6">
				<div class="mx-auto max-w-[90rem]">
					{#if current === 'list'}
						<Overview onopen={go} />
					{:else}
						{#await loading}
							<p class="k-note">{t('Cargando…', 'Loading…')}</p>
						{:then module}
							<module.default />
						{:catch}
							<p role="alert">{t('No se pudo cargar la sección.', 'The section did not load.')}</p>
						{/await}
					{/if}
					<footer class="mt-8 flex items-center justify-between gap-3 border-t pt-4">
						{#if index > 0}
							<Button.Root class="k-btn" onclick={() => go(pages[index - 1])}>
								{t('Anterior', 'Previous')}
							</Button.Root>
						{:else}
							<span></span>
						{/if}
						<bdi class="k-note">{index || '✓'} / {sections.length}</bdi>
						{#if index < pages.length - 1}
							<Button.Root class="k-btn" onclick={() => go(pages[index + 1])}>
								{t('Siguiente', 'Next')}
							</Button.Root>
						{:else}
							<span></span>
						{/if}
					</footer>
				</div>
			</main>
		</div>

		{#if narrow.current}
			<Sheet open={menuOpen} onclose={() => (menuOpen = false)} title={t('Secciones', 'Sections')}>
				{@render menu()}
			</Sheet>
			<Sheet
				open={settingsOpen}
				onclose={() => (settingsOpen = false)}
				title={t('Ajustes', 'Settings')}
			>
				<!-- Two columns: the labels in one, the controls in the other. -->
				<div class="k-settings">{@render settings()}</div>
			</Sheet>
		{/if}
	</div>
</LocaleProvider>
