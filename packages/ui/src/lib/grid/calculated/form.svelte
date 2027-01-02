<!-- The fields of a calculated column. -->
<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { Button } from '../../button/index.js';
	import { Input } from '../../input/index.js';
	import { Menu } from '../../menu/index.js';
	import * as Mention from '../../mention/index.parts.js';
	import { expressionFunctions } from '../data/expression.js';
	import { byMatch } from '../match.js';
	import Choice from '../parts/choice.svelte';
	import type { CalculatedDraft, CalculatedKit, CalculatedTarget } from './index.js';

	let { kit, target, done }: { kit: CalculatedKit; target: CalculatedTarget; done: () => void } =
		$props();

	const uid = $props.id();
	const words = untrack(() => kit.words());
	let draft = $state<CalculatedDraft>(untrack(() => ({ ...target.draft })));
	let submitted = $state(false);
	let field = $state<HTMLElement>();

	/** A name that cannot go between brackets gives its id. */
	const columns = untrack(() =>
		target.columns.map((c) => ({
			id: c.id,
			label:
				/[\]#]/.test(c.name) ||
				target.columns.filter((x) => x.name.toLowerCase() === c.name.toLowerCase()).length > 1
					? c.id
					: c.name
		}))
	);
	const functions = [...expressionFunctions().keys()].sort();
	const triggers = [
		{
			char: '[',
			items: (query: string) => byMatch(columns, query, (column) => [column.label]),
			debounce: 0,
			allowSpaces: true,
			getToken: (column: (typeof columns)[number]) => ({
				trigger: '[',
				id: column.id,
				label: column.label
			})
		}
	];

	const result = $derived(kit.check(target, draft));
	const nameError = $derived.by(() => {
		const name = draft.name.trim().toLowerCase();
		if (!name) return words.nameRequired;
		if (target.columns.some((c) => c.name.toLowerCase() === name)) return words.nameTaken;
	});
	const showNameError = $derived(submitted || draft.name.trim() !== '' ? nameError : undefined);
	// No error while the user writes the name of a column, between its brackets.
	const showError = $derived(
		submitted || (draft.expression.trim() !== '' && !/\[[^\]]*$/.test(draft.expression))
			? result.error
			: undefined
	);

	const formats = (['auto', 'number', 'integer', 'percent', 'currency', 'text'] as const).map(
		(f) => [f, words[f]] as const
	);
	const totals = (['none', 'sum', 'avg', 'min', 'max', 'count'] as const).map(
		(f) => [f, words[f]] as const
	);

	const input = () => field?.querySelector('input');
	/** Puts a text at the caret of the expression, and the caret `back` characters before its end. */
	async function insert(text: string, back = 0) {
		const element = input();
		const from = element?.selectionStart ?? draft.expression.length;
		const to = element?.selectionEnd ?? from;
		draft.expression = draft.expression.slice(0, from) + text + draft.expression.slice(to);
		await tick();
		// After the menu gives the focus back to its button.
		requestAnimationFrame(() => {
			const next = input();
			next?.focus();
			next?.setSelectionRange(from + text.length - back, from + text.length - back);
		});
	}

	function submit(event: SubmitEvent) {
		event.preventDefault();
		submitted = true;
		if (nameError || result.error) return;
		kit.save(target, $state.snapshot(draft));
		done();
	}
</script>

<form class="hkg-form" onsubmit={submit} novalidate>
	<div class="hkg-field">
		<label for="{uid}-name">{words.name}</label>
		<Input
			id="{uid}-name"
			class="hkg-in"
			bind:value={draft.name}
			autocomplete="off"
			aria-invalid={showNameError ? true : undefined}
			aria-describedby={showNameError ? `${uid}-name-error` : undefined}
		/>
		{#if showNameError}
			<p id="{uid}-name-error" class="hkg-hint hkg-error">{showNameError}</p>
		{/if}
	</div>

	<div class="hkg-field">
		<label for="{uid}-expression">{words.expression}</label>
		<div bind:this={field}>
			<Mention.Root {triggers} insertSpace={false}>
				<Mention.Input
					id="{uid}-expression"
					class="hkg-in hkg-code"
					dir="ltr"
					value={draft.expression}
					onValueChange={(next: string) => (draft.expression = next)}
					serialize={(segments) =>
						segments.map((s) => (typeof s === 'string' ? s : `[${s.label}]`)).join('')}
					parse={(text: string) => [text]}
					getTokenText={(token) => `[${token.label}]`}
					autocomplete="off"
					autocapitalize="off"
					spellcheck={false}
					aria-invalid={showError ? true : undefined}
					aria-describedby="{uid}-hint {uid}-result"
				/>
				<!-- Below the field, over the help line: the labels and the title stay in sight. It goes up only with no room. -->
				<Mention.Popup class="hkg-options" placement="bottom-start" offset={4}>
					<Mention.List>
						{#snippet children(column: (typeof columns)[number])}
							<Mention.Item item={column} class="hkg-option">{column.label}</Mention.Item>
						{/snippet}
					</Mention.List>
				</Mention.Popup>
			</Mention.Root>
		</div>
		<p id="{uid}-hint" class="hkg-hint">{words.hint}</p>
		<div class="hkg-row">
			{@render insertMenu(
				words.insertColumn,
				columns.map((column) => [column.label, () => insert(`[${column.label}]`)])
			)}
			{@render insertMenu(
				words.insertFunction,
				functions.map((name) => [name, () => insert(`${name}()`, 1)])
			)}
		</div>
		<div id="{uid}-result" aria-live="polite">
			{#if showError}
				<p class="hkg-hint hkg-error">{showError}</p>
			{:else if result.preview !== undefined}
				<p class="hkg-hint">{words.preview(result.preview)}</p>
			{/if}
		</div>
	</div>

	<div class="hkg-pair">
		<div class="hkg-field">
			<label for="{uid}-format">{words.format}</label>
			<Choice
				id="{uid}-format"
				label={words.format}
				value={draft.format}
				options={formats}
				onchange={(next) => (draft.format = next as CalculatedDraft['format'])}
			/>
		</div>
		{#if target.totals}
			<div class="hkg-field">
				<label for="{uid}-total">{words.total}</label>
				<Choice
					id="{uid}-total"
					label={words.total}
					value={draft.total}
					options={totals}
					onchange={(next) => (draft.total = next as CalculatedDraft['total'])}
				/>
			</div>
		{/if}
		{#if draft.format === 'number' || draft.format === 'percent' || draft.format === 'currency'}
			<div class="hkg-field">
				<label for="{uid}-decimals">{words.decimals}</label>
				<Input
					id="{uid}-decimals"
					class="hkg-in"
					inputmode="numeric"
					value={draft.decimals === undefined ? '' : String(draft.decimals)}
					oninput={(event) => {
						const n = Number.parseInt(event.currentTarget.value, 10);
						draft.decimals = n >= 0 && n <= 10 ? n : undefined;
					}}
				/>
			</div>
			{#if draft.format === 'currency'}
				<div class="hkg-field">
					<label for="{uid}-currency">{words.currencyCode}</label>
					<Input
						id="{uid}-currency"
						class="hkg-in"
						maxlength={3}
						bind:value={draft.currency}
						autocomplete="off"
					/>
				</div>
			{/if}
		{/if}
	</div>

	<div class="hkg-row hkg-end">
		<Button.Root class="hkg-btn" onclick={done}>{words.cancel}</Button.Root>
		<Button.Root class="hkg-btn" type="submit" data-primary>{words.save}</Button.Root>
	</div>
</form>

{#snippet insertMenu(label: string, items: [text: string, run: () => void][])}
	<Menu.Root>
		<Menu.Trigger class="hkg-btn">{label}</Menu.Trigger>
		<Menu.Content class="hkg-menu" aria-label={label}>
			{#each items as [text, run] (text)}
				<Menu.Item class="hkg-item" onAction={run}>{text}</Menu.Item>
			{/each}
		</Menu.Content>
	</Menu.Root>
{/snippet}

<style>
	:global(:where(.hkg-code)) {
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	}
	.hkg-pair {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1rem;
	}
</style>
