<!--
	The steps of an import: the file, the columns and the preview with the problems of each cell.
-->
<script lang="ts">
	import Icon from '../icon.svelte';
	import { onDestroy, onMount, untrack } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import * as Checkbox from '../../checkbox/index.parts.js';
	import * as Dialog from '../../dialog/index.parts.js';
	import * as FileUpload from '../../file-upload/index.parts.js';
	import { Label } from '../../label/index.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import * as Select from '../../select/index.parts.js';
	import { announcePolite } from '../../primitives/live-announcer.js';
	import type { ColumnDef, Renderer, Source } from '../core.js';
	import Grid from '../grid.svelte';
	import ProgressBar from '../overlays/progress-bar.svelte';
	import {
		convert,
		filled,
		guess,
		guessByValues,
		pacer,
		targetsOf,
		titleLine,
		type Converted
	} from './convert.js';
	import type { GridImportMessages } from './messages.js';
	import {
		ImportError,
		MAX_BYTES,
		readSheets,
		type ImportLimits,
		type ImportSheet
	} from './read.js';

	type Result = {
		rows: Record<string, unknown>[];
		errors: { line: number; key: string; text: string; message: string }[];
		fileName: string | undefined;
	};

	let {
		items,
		columns,
		required,
		onImport,
		words,
		locale,
		timeZone,
		limits,
		input,
		close
	}: {
		items: readonly unknown[] | Source<unknown>;
		columns: readonly (ColumnDef<unknown> & { id?: string })[];
		required: readonly string[];
		onImport: (result: Result) => void | PromiseLike<unknown>;
		words: GridImportMessages;
		locale: string | undefined;
		timeZone: 'local' | 'utc';
		limits: ImportLimits | undefined;
		input: File | string | undefined;
		close: () => void;
	} = $props();

	/** Some rows of the grid, for the types of the fields. */
	const sample = untrack(() => {
		if (Array.isArray(items)) return items.slice(0, 50);
		const source = items as Source<unknown>;
		const out: unknown[] = [];
		for (let i = 0; i < Math.min(50, source.length); i++) {
			const row = source.row(i);
			if (row !== undefined) out.push(row);
		}
		return out;
	});
	const targets = untrack(() => targetsOf(columns, required, sample));
	const number = $derived(new Intl.NumberFormat(locale));
	const num = (n: number) => number.format(n);
	// For the values of the preview: all the decimals that the number has.
	const precise = $derived(new Intl.NumberFormat(locale, { maximumSignificantDigits: 15 }));
	// One formatter for all the dates: `toLocaleDateString` makes a new one in each call.
	const dates = $derived(
		new Intl.DateTimeFormat(locale, { timeZone: timeZone === 'utc' ? 'UTC' : undefined })
	);

	let step = $state<'file' | 'columns' | 'preview'>('file');
	let busy = $state<string>();
	// A value of the script: a button that goes away must not read a value of its own block.
	const working = $derived(!!busy);
	let progress = $state(0);
	let failure = $state<string>();
	let sheets = $state.raw<ImportSheet[]>([]);
	let sheet = $state(0);
	let start = $state(0);
	let fileName = $state<string>();
	let mapping = $state<number[]>([]);
	/** The field whose column comes from its values and not from its title, or -1. */
	let guessed = $state(-1);
	let records = $state.raw<Converted[]>([]);
	let onlyProblems = $state(false);
	let announcement = $state('');
	let box: HTMLElement | undefined = $state();

	const rows = $derived(sheets[sheet]?.rows ?? []);
	/** The number of the line of the titles, from 0, or -1. */
	const titles = $derived(start - 1);
	const letter = (c: number) => {
		let name = '';
		for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26))
			name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
		return name;
	};
	const width = $derived(rows.reduce((max, row) => Math.max(max, row.length), 0));
	const sources = $derived(
		Array.from({ length: width }, (_, c) => {
			const title = titles >= 0 ? rows[titles]?.[c] : undefined;
			return {
				id: String(c),
				name:
					title === null || title === undefined || title === ''
						? words.column(letter(c))
						: String(title)
			};
		})
	);
	const used = $derived(filled(rows, start));
	const leftOut = $derived(used.filter((c) => !mapping.includes(c)));
	const free = $derived(targets.flatMap((_, t) => (mapping[t] >= 0 ? [] : [t])));
	const missing = $derived(
		targets.filter((t, i) => t.required && !(mapping[i] >= 0)).map((t) => t.header)
	);
	const bad = $derived(records.filter((r) => Object.keys(r.errors).length));
	const good = $derived(records.length - bad.length);

	function sampleOf(column: number) {
		if (!(column >= 0)) return '';
		for (let i = start; i < Math.min(rows.length, start + 20); i++) {
			const v = rows[i]?.[column];
			if (v === null || v === undefined || v === '') continue;
			if (v instanceof Date) return dates.format(v);
			return String(typeof v === 'object' ? v.error : v).slice(0, 80);
		}
		return '';
	}

	/** Guesses the column of each field, from the titles and then from the values. */
	function match() {
		// Without titles, the columns go in their order.
		const next =
			start > 0 ? guess(rows[start - 1], targets) : targets.map((_, i) => (i < width ? i : -1));
		const found =
			start > 0
				? guessByValues(rows, start, targets, next, { locale, timeZone, words })
				: undefined;
		guessed = found ? found[0] : -1;
		if (found) next[found[0]] = found[1];
		mapping = next;
	}
	function arrange() {
		start = titleLine(rows, targets) + 1;
		match();
	}
	/** The user chooses the column of a field. */
	function give(field: number, column: number) {
		mapping[field] = column;
		if (field === guessed) guessed = -1;
	}

	let job: AbortController | undefined;
	onDestroy(() => job?.abort());

	async function open(source: File | string) {
		job?.abort();
		const own = (job = new AbortController());
		failure = undefined;
		busy = words.reading;
		progress = 0;
		try {
			const list = await readSheets(source, limits, pacer(own.signal), locale);
			if (own.signal.aborted) return;
			sheets = list;
			sheet = 0;
			fileName = typeof source === 'string' ? undefined : source.name;
			arrange();
			step = 'columns';
			focusStep();
		} catch (error) {
			if (own.signal.aborted) return;
			failure = error instanceof ImportError ? words[error.code] : words.damaged;
			step = 'file';
		} finally {
			if (job === own) busy = undefined;
		}
	}

	async function preview() {
		job?.abort();
		const own = (job = new AbortController());
		failure = undefined;
		busy = words.checking;
		progress = 0;
		try {
			const next = await convert(rows, start, targets, mapping, {
				locale,
				timeZone,
				words,
				signal: own.signal,
				onProgress: (done) => (progress = done)
			});
			records = next;
			onlyProblems = false;
			if (!next.length) failure = words.empty;
			else {
				step = 'preview';
				focusStep();
				const wrong = next.filter((r) => Object.keys(r.errors).length).length;
				announcement = words.summary(next.length, num(next.length), wrong, num(wrong));
				announcePolite(announcement);
			}
		} catch (error) {
			if (!own.signal.aborted) failure = error instanceof Error ? error.message : words.failed;
		} finally {
			if (job === own) busy = undefined;
		}
	}

	async function finish() {
		const result: Result = {
			rows: records.filter((r) => !Object.keys(r.errors).length).map((r) => r.record),
			errors: bad.flatMap((r) =>
				Object.entries(r.errors).map(([key, message]) => ({
					line: r.line,
					key,
					text: r.texts[key],
					message
				}))
			),
			fileName
		};
		failure = undefined;
		busy = words.title;
		progress = 0;
		try {
			await onImport(result);
			announcePolite(words.done(result.rows.length, num(result.rows.length)));
			close();
		} catch (error) {
			failure = `${words.failed}${error instanceof Error && error.message ? `: ${error.message}` : ''}`;
			busy = undefined;
		}
	}

	/** After a change of step, the focus goes to the first control of the new one. */
	function focusStep() {
		requestAnimationFrame(() =>
			box?.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true })
		);
	}

	function paste(event: ClipboardEvent) {
		if (event.defaultPrevented || step !== 'file' || busy) return;
		const data = event.clipboardData;
		const file = data?.files[0];
		const text = data?.getData('text/plain');
		if (!file && !text?.trim()) return;
		event.preventDefault();
		void open(file ?? text!);
	}

	// A file from your code, at the start or while the dialog is open.
	$effect(() => {
		const next = input;
		if (next !== undefined) untrack(() => void open(next));
	});

	onMount(() => {
		// The panel loads after the dialog opens, so the dialog could not give it the focus.
		if (input === undefined) focusStep();
		// A paste anywhere in the dialog, also with the focus on the dialog itself.
		const dialog = box?.closest<HTMLElement>('[role=dialog]');
		dialog?.addEventListener('paste', paste);
		return () => dialog?.removeEventListener('paste', paste);
	});

	const headerOf = (key: string) => targets.find((t) => t.key === key)?.header ?? key;
	/** A cell of the preview, with a mark when its value is wrong. */
	const marked =
		(key: string): Renderer<{ row: Converted; value: unknown }> =>
		(element, context) => {
			const clear = () => {
				element.removeAttribute('data-invalid');
				element.removeAttribute('aria-invalid');
				element.removeAttribute('title');
			};
			const paint = ({ row, value }: { row: Converted; value: unknown }) => {
				element.textContent = String(value ?? '');
				const message = row.errors[key];
				if (message === undefined) return clear();
				element.setAttribute('data-invalid', '');
				element.setAttribute('aria-invalid', 'true');
				element.title = message;
			};
			paint(context);
			return { update: paint, destroy: clear };
		};

	const shown = (row: Converted, target: (typeof targets)[number]) => {
		const { key, def } = target;
		if (key in row.errors) return row.texts[key];
		const value = row.record[key];
		if (value === undefined || value === null) return '';
		if (def.format)
			try {
				return def.format(value, row.record);
			} catch {
				// A format can need a field that the file does not have.
			}
		// As the grid shows them: the label of an option, and the words for true and false.
		const choice = target.choices?.find((c) => c.value === value);
		if (choice) return choice.label;
		if (typeof value === 'boolean') return words[value ? 'yes' : 'no'];
		if (typeof value === 'number') return precise.format(value);
		if (typeof value === 'bigint') return number.format(value);
		return value instanceof Date ? dates.format(value) : String(value);
	};
	const problems = (row: Converted) =>
		Object.entries(row.errors)
			.map(([key, message]) => `${headerOf(key)}: ${message}`)
			.join('. ');
	/** The problems of a row, also as a tooltip for a text that does not fit. */
	const listed: Renderer<{ value: unknown }> = (element, context) => {
		const paint = ({ value }: { value: unknown }) => {
			element.textContent = element.title = String(value ?? '');
		};
		paint(context);
		return { update: paint, destroy: () => element.removeAttribute('title') };
	};
	const previewColumns = $derived.by(() => {
		const list: ColumnDef<Converted>[] = [
			{ id: 'line', header: words.line, accessorKey: 'line', width: 72, align: 'right' }
		];
		targets.forEach((target, i) => {
			if (!(mapping[i] >= 0)) return;
			list.push({
				id: `f-${target.key}`,
				header: target.header,
				accessor: (row) => shown(row, target),
				cell: marked(target.key) as never,
				align:
					target.def.align ??
					(target.kind === 'number' || target.kind === 'bigint' ? 'right' : undefined),
				minWidth: 110
			});
		});
		// The problems stay in view while the data scrolls. A narrow screen has no room to pin them, so
		// there they come first, after the number of the line.
		if (bad.length) {
			const wide = matchMedia('(min-width: 640px)').matches;
			list.splice(wide ? list.length : 1, 0, {
				id: 'problems',
				header: words.problems,
				accessor: problems,
				cell: listed as never,
				pin: wide ? 'right' : undefined,
				width: wide ? 240 : 200
			});
		}
		return list;
	});
	const visible = $derived(onlyProblems ? bad : records);
</script>

{#snippet choice(
	label: string,
	list: { id: string; name: string }[],
	value: string,
	pick: (next: string) => void,
	focus = false,
	text = ''
)}
	<Select.Root
		items={list}
		{value}
		controlledValue
		aria-label={label}
		onChange={(next) => pick(next as string)}
	>
		<Select.Trigger class="hkg-imp-select" data-autofocus={focus || undefined}>
			{#if text}{text}{:else}<Select.Value />{/if}
		</Select.Trigger>
		<Select.Popover class="hkg-imp-popover">
			<Select.List>
				{#each list as item (item.id)}
					<Select.Item id={item.id} class="hkg-imp-item">{item.name}</Select.Item>
				{/each}
			</Select.List>
		</Select.Popover>
	</Select.Root>
{/snippet}

<!-- What the import does with the columns of the file, and one step to change it. -->
{#snippet notes(again: () => void)}
	{#if leftOut.length}
		<div class="hkg-imp-left">
			<span>
				{words.leftOut(
					leftOut.length,
					num(leftOut.length),
					leftOut.map((c) => sources[c].name).join(', ')
				)}
			</span>
			{#if free.length}
				<!-- A file can have many columns. The table has all of them. -->
				<!-- One line for each column: its name, and the field that gets it. -->
				{#each leftOut.slice(0, 4) as column (column)}
					<span class="hkg-imp-column" aria-hidden="true">{sources[column].name}</span>
					{@render choice(
						words.assign(sources[column].name),
						free.map((t) => ({ id: String(t), name: targets[t].header })),
						'',
						(next) => {
							give(Number(next), column);
							again();
						},
						false,
						words.skip
					)}
				{/each}
			{/if}
		</div>
	{/if}
	{#if guessed >= 0 && mapping[guessed] >= 0}
		<p class="hkg-imp-guess">
			{words.guess(sources[mapping[guessed]].name, targets[guessed].header)}
		</p>
	{/if}
{/snippet}

{#snippet content()}
	<div class="hkg-imp-body" bind:this={box} data-step={step}>
		<header class="hkg-imp-head">
			<Dialog.Title class="hkg-imp-title">{words.title}</Dialog.Title>
			{#if fileName && step !== 'file'}<span class="hkg-imp-file">{fileName}</span>{/if}
			<Dialog.Close class="hkg-imp-close" aria-label={words.close}>
				<Icon name="close" />
			</Dialog.Close>
		</header>

		{#if failure}<p class="hkg-imp-failure" role="alert">{failure}</p>{/if}
		{#if busy}
			<div class="hkg-imp-busy">
				<span role="status">{busy}</span>
				<ProgressBar value={progress || null} label={busy} />
			</div>
		{/if}

		{#if step === 'file'}
			<FileUpload.Root
				class="hkg-imp-pick"
				accept=".xlsx,.csv,.tsv,.tab,.txt,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
				maxSize={limits?.bytes ?? MAX_BYTES}
				maxFiles={1}
				onFilesChange={(files) => {
					const file = files[0]?.file;
					if (file) void open(file);
				}}
				onRemove={() => {
					job?.abort();
					busy = undefined;
					failure = undefined;
				}}
			>
				<FileUpload.Dropzone
					class="hkg-imp-drop"
					aria-label={words.drop}
					data-autofocus
					disabled={working}
				>
					{#snippet children({ dragging })}
						<span class="hkg-imp-drop-text">{dragging ? words.dropping : words.drop}</span>
						<span class="hkg-imp-hint">{words.paste}</span>
					{/snippet}
				</FileUpload.Dropzone>
				<!-- The reasons for a file that is not taken: its type or its size. -->
				<FileUpload.Rejections class="hkg-imp-rejected" />
				<!-- The file that is read now, or the one that could not be read. -->
				<FileUpload.List class="hkg-imp-files">
					{#snippet children(file)}
						<FileUpload.Item {file} class="hkg-imp-chosen">
							<span class="hkg-imp-name">{file.name}</span>
							<FileUpload.ItemStatus class="hkg-imp-size" />
							<FileUpload.Remove class="hkg-imp-remove">
								<Icon name="close" />
							</FileUpload.Remove>
						</FileUpload.Item>
					{/snippet}
				</FileUpload.List>
			</FileUpload.Root>
		{:else if step === 'columns'}
			<div class="hkg-imp-options">
				{#if sheets.length > 1}
					<div class="hkg-imp-option">
						<span aria-hidden="true">{words.sheet}</span>
						{@render choice(
							words.sheet,
							sheets.map((s, i) => ({ id: String(i), name: s.name })),
							String(sheet),
							(next) => {
								sheet = Number(next);
								arrange();
							}
						)}
					</div>
				{/if}
				<div class="hkg-imp-option">
					<span aria-hidden="true">{words.headerRow}</span>
					{@render choice(
						words.headerRow,
						[
							{ id: '0', name: words.noHeader },
							...Array.from({ length: Math.min(5, rows.length) }, (_, i) => ({
								id: String(i + 1),
								name: words.row(i + 1)
							}))
						],
						String(start),
						(next) => {
							start = Number(next);
							match();
						},
						true
					)}
				</div>
			</div>
			{@render notes(() => {})}
			<div class="hkg-imp-scroll">
				<table class="hkg-imp-map">
					<thead>
						<tr>
							<th scope="col">{words.field}</th>
							<th scope="col">{words.source}</th>
							<th scope="col">{words.sample}</th>
						</tr>
					</thead>
					<tbody>
						{#each targets as target, i (target.key)}
							<tr>
								<th scope="row">
									{target.header}
									{#if target.required}<span class="hkg-imp-required">{words.required}</span>{/if}
									{#if i === guessed}<span class="hkg-imp-guessed">{words.guessed}</span>{/if}
								</th>
								<td>
									{@render choice(
										`${words.source}: ${target.header}`,
										[{ id: '-1', name: words.skip }, ...sources],
										String(mapping[i] ?? -1),
										(next) => give(i, Number(next))
									)}
								</td>
								<td class="hkg-imp-sample">{sampleOf(mapping[i])}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<footer class="hkg-imp-foot">
				<span class="hkg-imp-note" role="status">
					{missing.length ? words.missing(missing.join(', ')) : ''}
				</span>
				<Button.Root
					class="hkg-imp-button"
					onclick={() => {
						job?.abort();
						busy = undefined;
						step = 'file';
						failure = undefined;
						focusStep();
					}}
				>
					{words.back}
				</Button.Root>
				<Button.Root
					class="hkg-imp-button hkg-imp-main"
					disabled={!!missing.length || !mapping.some((c) => c >= 0)}
					pending={working}
					onclick={() => void preview()}
				>
					{words.preview}
				</Button.Root>
			</footer>
		{:else}
			<div class="hkg-imp-options">
				<p class="hkg-imp-summary">{announcement}</p>
				{#if bad.length}
					<Label class="hkg-imp-only">
						<Checkbox.Root
							class="hkg-imp-check"
							checked={onlyProblems}
							onCheckedChange={(next) => (onlyProblems = next)}
							aria-label={words.onlyProblems}
						>
							<Checkbox.Indicator>✓</Checkbox.Indicator>
						</Checkbox.Root>
						{words.onlyProblems}
					</Label>
				{/if}
			</div>
			{@render notes(() => void preview())}
			<div class="hkg-imp-preview">
				<Grid
					items={visible}
					columns={previewColumns as never}
					getKey={(row: Converted) => row.line}
					{locale}
					fit
					style="max-height: min(360px, 45dvh)"
					aria-label={words.preview}
				/>
			</div>
			<footer class="hkg-imp-foot">
				<Button.Root
					class="hkg-imp-button"
					data-autofocus
					disabled={working}
					onclick={() => {
						step = 'columns';
						failure = undefined;
						focusStep();
					}}
				>
					{words.back}
				</Button.Root>
				<Button.Root
					class="hkg-imp-button hkg-imp-main"
					disabled={!good}
					pending={working}
					onclick={() => void finish()}
				>
					{words.importRows(good, num(good))}
				</Button.Root>
			</footer>
		{/if}
	</div>
{/snippet}

{#if locale}
	<LocaleProvider {locale}>{@render content()}</LocaleProvider>
{:else}
	{@render content()}
{/if}

<style>
	.hkg-imp-body {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
		padding: 16px;
		font:
			14px/1.45 system-ui,
			sans-serif;
	}
	.hkg-imp-head {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.hkg-imp-head :global(.hkg-imp-title) {
		margin: 0;
		font-size: 17px;
		font-weight: 600;
	}
	.hkg-imp-file {
		overflow: hidden;
		color: color-mix(in srgb, CanvasText 65%, Canvas);
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.hkg-imp-head :global(.hkg-imp-close) {
		flex: none;
		width: 32px;
		height: 32px;
		margin-inline-start: auto;
		border: 0;
		border-radius: var(--hkg-radius, 6px);
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.hkg-imp-head :global(.hkg-imp-close:hover) {
		background: color-mix(in srgb, CanvasText 8%, Canvas);
	}
	.hkg-imp-body :global(.hkg-imp-drop) {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		min-height: 180px;
		padding: 24px;
		border: 2px dashed color-mix(in srgb, CanvasText 25%, transparent);
		border-radius: var(--hkg-radius, 10px);
		background: none;
		color: inherit;
		font: inherit;
		text-align: center;
		cursor: pointer;
	}
	.hkg-imp-body :global(.hkg-imp-drop:hover) {
		background: color-mix(in srgb, CanvasText 4%, transparent);
	}
	.hkg-imp-body :global(.hkg-imp-drop[data-drop-target]) {
		border-color: var(--hkg-accent, Highlight);
		background: color-mix(in srgb, var(--hkg-accent, Highlight) 10%, transparent);
	}
	.hkg-imp-drop-text {
		font-weight: 600;
	}
	.hkg-imp-hint,
	.hkg-imp-sample,
	.hkg-imp-note {
		color: color-mix(in srgb, CanvasText 65%, Canvas);
	}
	.hkg-imp-body :global(.hkg-imp-pick) {
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}
	.hkg-imp-body :global(.hkg-imp-rejected),
	.hkg-imp-body :global(.hkg-imp-files) {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.hkg-imp-body :global(.hkg-imp-chosen) {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 4px 4px 4px 12px;
		border: 1px solid color-mix(in srgb, CanvasText 16%, transparent);
		border-radius: var(--hkg-radius, 8px);
	}
	.hkg-imp-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.hkg-imp-body :global(.hkg-imp-size) {
		flex: none;
		color: color-mix(in srgb, CanvasText 65%, Canvas);
	}
	.hkg-imp-body :global(.hkg-imp-remove) {
		flex: none;
		width: 32px;
		height: 32px;
		margin-inline-start: auto;
		border: 0;
		border-radius: var(--hkg-radius, 6px);
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	.hkg-imp-body :global(.hkg-imp-remove:hover) {
		background: color-mix(in srgb, CanvasText 8%, transparent);
	}
	.hkg-imp-failure,
	.hkg-imp-body :global(.hkg-imp-rejected li) {
		margin: 0;
		padding: 8px 12px;
		border: 1px solid color-mix(in srgb, #d0342c 60%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: color-mix(in srgb, #d0342c 10%, transparent);
	}
	.hkg-imp-busy {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.hkg-imp-busy :global(.hkg-progress) {
		flex: 1;
		height: 8px;
	}
	.hkg-imp-options {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 24px;
	}
	.hkg-imp-option,
	.hkg-imp-body :global(.hkg-imp-only) {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.hkg-imp-left {
		display: grid;
		grid-template-columns: minmax(0, max-content) minmax(0, max-content);
		justify-content: start;
		align-items: center;
		gap: 6px 12px;
		padding: 8px 12px;
		border: 1px solid color-mix(in srgb, #b7791f 55%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: color-mix(in srgb, #b7791f 10%, transparent);
	}
	.hkg-imp-left > :first-child {
		grid-column: 1 / -1;
	}
	.hkg-imp-column {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.hkg-imp-left :global(.hkg-imp-select) {
		min-width: 0;
	}
	.hkg-imp-guess {
		margin: 0;
	}
	.hkg-imp-guessed {
		margin-inline-start: 6px;
		padding: 1px 6px;
		border: 1px solid color-mix(in srgb, #b7791f 55%, transparent);
		border-radius: var(--hkg-radius, 10px);
		background: color-mix(in srgb, #b7791f 10%, transparent);
		font-size: 12px;
		white-space: nowrap;
	}
	.hkg-imp-summary {
		flex: 1 1 260px;
		margin: 0;
	}
	.hkg-imp-body :global(.hkg-imp-check) {
		display: inline-grid;
		place-items: center;
		width: 18px;
		height: 18px;
		padding: 0;
		border: 1px solid color-mix(in srgb, CanvasText 40%, transparent);
		border-radius: var(--hkg-radius, 4px);
		background: Canvas;
		color: CanvasText;
		font-size: 13px;
		line-height: 1;
		cursor: pointer;
	}
	.hkg-imp-scroll {
		overflow: auto;
		max-height: min(380px, 48dvh);
		border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
		border-radius: var(--hkg-radius, 8px);
	}
	.hkg-imp-map {
		width: 100%;
		border-collapse: collapse;
	}
	.hkg-imp-map :is(th, td) {
		padding: 6px 10px;
		border-block-end: 1px solid color-mix(in srgb, CanvasText 10%, transparent);
		text-align: start;
		font-weight: normal;
	}
	.hkg-imp-map thead th {
		position: sticky;
		top: 0;
		background: Canvas;
		font-weight: 600;
	}
	.hkg-imp-required {
		margin-inline-start: 6px;
		color: color-mix(in srgb, CanvasText 65%, Canvas);
		font-size: 12px;
	}
	.hkg-imp-sample {
		max-width: 200px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.hkg-imp-body :global(.hkg-imp-select) {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		min-width: 170px;
		max-width: 260px;
		min-height: 32px;
		padding: 2px 10px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		font: inherit;
		text-align: start;
		cursor: pointer;
	}
	.hkg-imp-body :global(.hkg-imp-select)::after {
		content: '';
		flex: none;
		width: 6px;
		height: 6px;
		border: solid currentColor;
		border-width: 0 1.5px 1.5px 0;
		rotate: 45deg;
		translate: 0 -2px;
	}
	:global(:where(.hkg-imp-popover)) {
		min-width: var(--trigger-width, 170px);
		max-height: min(300px, 50dvh);
		overflow: auto;
		padding: 4px;
		border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 8px 28px rgb(0 0 0 / 18%);
		font:
			14px/1.45 system-ui,
			sans-serif;
	}
	:global(:where(.hkg-imp-item)) {
		padding: 6px 10px;
		border-radius: var(--hkg-radius, 5px);
		cursor: default;
	}
	:global(
		:where(.hkg-imp-item[data-highlighted], .hkg-imp-item[data-focus-visible], .hkg-imp-item:hover)
	) {
		background: color-mix(in srgb, CanvasText 9%, Canvas);
	}
	:global(:where(.hkg-imp-item[aria-selected='true'])) {
		font-weight: 600;
	}
	.hkg-imp-preview {
		min-width: 0;
		border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
		border-radius: var(--hkg-radius, 8px);
		overflow: hidden;
	}
	.hkg-imp-preview :global([data-grid] [role='row']) {
		border-block-end: 1px solid color-mix(in srgb, CanvasText 8%, transparent);
	}
	.hkg-imp-preview :global([data-grid] [data-invalid]) {
		background: color-mix(in srgb, #d0342c 16%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in srgb, #d0342c 60%, transparent);
	}
	.hkg-imp-foot {
		position: sticky;
		bottom: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
		margin: 0 -16px -16px;
		padding: 12px 16px;
		background: Canvas;
	}
	.hkg-imp-note {
		flex: 1;
		min-width: 0;
	}
	.hkg-imp-foot :global(.hkg-imp-button) {
		min-height: 36px;
		padding: 4px 16px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		font: inherit;
		cursor: pointer;
	}
	.hkg-imp-foot :global(.hkg-imp-main) {
		border-color: CanvasText;
		background: CanvasText;
		color: Canvas;
		font-weight: 600;
	}
	.hkg-imp-foot :global(.hkg-imp-button[disabled]),
	.hkg-imp-foot :global(.hkg-imp-button[aria-disabled='true']) {
		opacity: 0.45;
		cursor: default;
	}
	@media (pointer: coarse) {
		.hkg-imp-body :global(.hkg-imp-select),
		.hkg-imp-foot :global(.hkg-imp-button) {
			min-height: var(--hkg-touch, 44px);
		}
		.hkg-imp-head :global(.hkg-imp-close),
		.hkg-imp-body :global(.hkg-imp-remove) {
			width: var(--hkg-touch, 44px);
			height: var(--hkg-touch, 44px);
		}
		:global(:where(.hkg-imp-item)) {
			padding-block: 10px;
		}
	}
	@media (forced-colors: active) {
		.hkg-imp-preview :global([data-grid] [data-invalid]) {
			outline: 2px dashed CanvasText;
			outline-offset: -3px;
		}
		.hkg-imp-foot :global(.hkg-imp-main) {
			forced-color-adjust: none;
			border-color: Highlight;
			background: Highlight;
			color: HighlightText;
		}
	}
	@media (max-width: 520px) {
		.hkg-imp-map thead th:last-child,
		.hkg-imp-map .hkg-imp-sample {
			display: none;
		}
		.hkg-imp-body :global(.hkg-imp-select) {
			min-width: 130px;
		}
	}
</style>
