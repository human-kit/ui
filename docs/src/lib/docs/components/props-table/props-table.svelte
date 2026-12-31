<script lang="ts">
	import { Collapsible } from '../collapsible';
	import { ChevronDown } from '@lucide/svelte';
	import type { ApiProp } from '../../api-types.js';
	import CodeText from '../code-text/code-text.svelte';
	import { scrollEdgesX } from '$lib/docs/scroll-edges.js';

	interface Props {
		part: string;
		props: ApiProp[];
	}

	let { part, props }: Props = $props();

	// Prop / Type / Default share one grid template across the header and every
	// row so the columns line up; the trailing `1rem` track holds the chevron.
	//
	// The name column's minimum has to clear the longest prop in the library
	// (`shouldCloseOnInteractOutside`, measured at 185px / 11.6rem in this font),
	// because these minimums are explicit: a track never grows past them to fit
	// its content, so anything wider spills into the next column instead. At 6rem
	// that was every long name on a phone, printed on top of its own type.
	//
	// On a phone there is not room for three columns. The row has two lines instead: the name
	// and, under it, the type, with the chevron on the right; the default is in the detail.
	const wide = 'sm:grid-cols-[minmax(12rem,1fr)_minmax(8rem,1.4fr)_minmax(4rem,0.7fr)_1rem]';
	const columns = `grid grid-cols-[minmax(0,1fr)_1rem] ${wide}`;
	const detailColumns = `grid grid-cols-[5.5rem_minmax(0,1fr)] ${wide}`;

	// 12 + 8 + 4 + 1 tracks, three 0.75rem gaps, and 0.75rem of padding a side.
	// Set on the scroller's track so rows keep their borders and hover fills
	// across the full scroll width rather than stopping at the viewport. Only the
	// three-column layout needs it: that layout does not appear on a phone, but a
	// narrow box (a big text size) still scrolls, and the edges show it.
	const trackMinWidth = 'sm:min-w-[28.75rem]';

	// Type syntax coloring: TS primitives get one hue, every other identifier
	// (component types, DOM types, `function`, …) another, and punctuation stays
	// muted — so a union like `boolean | null` reads at a glance.
	const PRIMITIVES = new Set([
		'string',
		'number',
		'boolean',
		'bigint',
		'symbol',
		'null',
		'undefined',
		'void',
		'any',
		'unknown',
		'never',
		'object',
		'true',
		'false',
		'this'
	]);

	type TypeToken = { text: string; kind: 'primitive' | 'identifier' | 'punctuation' | 'space' };

	function tokenizeType(type: string): TypeToken[] {
		const tokens: TypeToken[] = [];
		// Identifiers (may include dots, e.g. `React.CSSProperties`), whitespace, or
		// a run of punctuation (`|`, `<`, `[]`, …).
		const pattern = /([A-Za-z_$][\w$.]*)|(\s+)|([^\sA-Za-z_$]+)/g;
		let match: RegExpExecArray | null;
		while ((match = pattern.exec(type)) !== null) {
			if (match[1] !== undefined) {
				tokens.push({
					text: match[1],
					kind: PRIMITIVES.has(match[1]) ? 'primitive' : 'identifier'
				});
			} else if (match[2] !== undefined) {
				tokens.push({ text: match[2], kind: 'space' });
			} else {
				tokens.push({ text: match[3], kind: 'punctuation' });
			}
		}
		return tokens;
	}
</script>

{#snippet coloredType(value: string)}
	<span class="font-mono text-xs">
		{#each tokenizeType(value) as token, i (i)}
			{#if token.kind === 'primitive'}
				<span class="text-blue-600 dark:text-blue-400">{token.text}</span>
			{:else if token.kind === 'identifier'}
				<span class="text-orange-600 dark:text-orange-400">{token.text}</span>
			{:else if token.kind === 'punctuation'}
				<span class="text-muted-foreground">{token.text}</span>
			{:else}
				{token.text}
			{/if}
		{/each}
	</span>
{/snippet}

<!-- Three columns from the `sm` width up, two lines for each row below it. When the box is
     narrower than the columns need (a big text size), it scrolls inside its own container,
     with a fade at the edges, and the page itself never scrolls sideways. Header and rows
     share one scroller so they stay in step. -->
<div class="not-prose overflow-hidden rounded-xl border">
	<div class="scroll-fade-x" style="--fade-bg: var(--surface)">
		<div class="overflow-x-auto" data-scroll-x {@attach scrollEdgesX}>
			<div class={trackMinWidth}>
				<div
					class="{columns} items-center gap-3 border-b bg-(--sink-bg) px-3 py-1.5 text-sm font-medium text-foreground max-sm:hidden"
				>
					<span>Prop</span>
					<span>Type</span>
					<span>Default</span>
					<span></span>
				</div>

				{#each props as prop (prop.name)}
					<!-- Each prop is a collapsible row: Prop / Type / Default stay visible, and
					     the full detail (name, description, boxed type, default) is revealed on
					     expand with the same height+opacity animation as the nav collapsibles. -->
					<Collapsible.Root id="{part}-{prop.name}" class="border-b last:border-b-0">
						<Collapsible.Trigger
							class="{columns} group w-full items-center gap-x-3 gap-y-0.5 px-3 py-1 text-left outline-none transition-colors hover:bg-(--press-bg) data-focus-visible:bg-(--press-bg)"
						>
							<span
								class="w-fit rounded bg-accent px-1.5 py-0.5 font-mono text-xs text-foreground max-sm:col-start-1 max-sm:row-start-1"
							>
								{prop.name}{prop.required ? '*' : ''}
							</span>
							<!-- Truncate long types/defaults to one line so every row keeps the
							     same height; the full value is shown in the expanded panel. -->
							<div class="min-w-0 truncate max-sm:col-start-1 max-sm:row-start-2">
								{@render coloredType(prop.type)}
							</div>
							{#if prop.default !== null}
								<div class="min-w-0 truncate max-sm:hidden">
									{@render coloredType(prop.default)}
								</div>
							{:else}
								<span class="text-muted-foreground max-sm:hidden">—</span>
							{/if}
							<ChevronDown
								class="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-open:rotate-180 max-sm:col-start-2 max-sm:row-span-2 max-sm:row-start-1"
							/>
						</Collapsible.Trigger>

						<Collapsible.Panel class="border-t">
							<!-- Reuse the row grid so labels sit in the first column (under Prop)
							     and values start in the second (under Type); `dd` margins reset
							     (the UA default indents them). Description sits last. -->
							<dl class="{detailColumns} gap-x-3 gap-y-2.5 p-3 py-2 text-sm [&_dd]:m-0">
								<dt class="text-muted-foreground">Name</dt>
								<dd class="min-w-0 wrap-break-word sm:col-span-3">
									<span class="font-mono text-xs text-foreground">{prop.name}</span>
									{#if prop.required}
										<span class="ml-1 text-xs text-muted-foreground">(required)</span>
									{/if}
								</dd>

								<dt class="text-muted-foreground">Type</dt>
								<dd class="min-w-0 wrap-break-word sm:col-span-3">
									{@render coloredType(prop.type)}
								</dd>

								<dt class="text-muted-foreground">Default</dt>
								<dd class="min-w-0 wrap-break-word sm:col-span-3">
									{#if prop.default !== null}
										{@render coloredType(prop.default)}
									{:else}
										<span class="text-muted-foreground">—</span>
									{/if}
								</dd>

								<dt class="text-muted-foreground">Description</dt>
								<dd class="min-w-0 text-subtle-foreground sm:col-span-3">
									<CodeText text={prop.description} />
								</dd>
							</dl>
						</Collapsible.Panel>
					</Collapsible.Root>
				{/each}
			</div>
		</div>
	</div>
</div>
