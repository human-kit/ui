<script lang="ts">
	import type { ApiDataAttribute } from '../../api-types.js';
	import CodeText from '../code-text/code-text.svelte';
	import { scrollEdgesX } from '$lib/docs/scroll-edges.js';

	interface Props {
		attributes: ApiDataAttribute[];
	}

	let { attributes }: Props = $props();

	// Attribute / Description share one grid template across the header and every
	// row so the two columns line up. `fr` tracks (not `auto`) keep the columns
	// aligned across the separate per-row grids.
	//
	// The name minimum clears the longest attribute in the library
	// (`data-number-field-scrub-area-cursor`, 35 characters ≈ 232px in this font).
	// These minimums are explicit, so a track never grows to fit its content —
	// a name wider than the track prints over the description instead.
	//
	// On a phone the two columns would not fit, so the description goes under the name.
	const columns =
		'grid grid-cols-[minmax(0,1fr)] sm:grid-cols-[minmax(15rem,1fr)_minmax(12rem,2.4fr)]';

	// 15 + 12 tracks, one 0.75rem gap, 0.75rem of padding a side.
	const trackMinWidth = 'sm:min-w-[28.5rem]';
</script>

<!-- Two columns from the `sm` width up, the description under the name below it. A box that
     is narrower than the columns need (a big text size) scrolls inside its own container,
     with a fade at the edges; the page itself must never scroll sideways. Header and rows
     share one scroller so they stay in step. -->
<div class="not-prose overflow-hidden rounded-xl border border-border">
	<div class="scroll-fade-x" style="--fade-bg: var(--surface)">
		<div class="overflow-x-auto" data-scroll-x {@attach scrollEdgesX}>
			<div class={trackMinWidth}>
				<div
					class="{columns} items-center gap-3 border-b border-border bg-(--sink-bg) px-3 py-1.5 text-sm font-medium text-foreground max-sm:hidden"
				>
					<span>Data attribute</span>
					<span>Description</span>
				</div>

				{#each attributes as attribute (attribute.name)}
					<!-- Data attributes are simple (name + description), so the description sits
					     in its own column rather than behind a collapsible. -->
					<div
						class="{columns} items-start gap-x-3 gap-y-1.5 border-b border-border-subtle px-3 py-2 last:border-b-0"
					>
						<span
							class="w-fit max-w-full rounded bg-accent px-1.5 py-0.5 font-mono text-xs break-all text-foreground"
						>
							{attribute.name}
						</span>
						<span class="text-sm text-subtle-foreground">
							<CodeText text={attribute.description} />
						</span>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>
