<script lang="ts">
	import { Rating } from '../index.js';

	type Props = {
		defaultValue?: number;
		name?: string;
		count?: number;
		/** More props of the root. */
		more?: Record<string, unknown>;
		/** Puts the rating after the form. */
		outside?: boolean;
		novalidate?: boolean;
		onsubmit?: (sent: string) => void;
	};

	let {
		defaultValue = 2,
		name = 'quality',
		count = 5,
		more,
		outside = false,
		novalidate = false,
		onsubmit
	}: Props = $props();
</script>

{#snippet rating()}
	<Rating.Root {defaultValue} {name} {count} {...more} aria-label="Quality" data-testid="root">
		{#each { length: count } as _, index (index)}
			<Rating.Item data-testid="item-{index}" style="width: 20px; height: 20px;" />
		{/each}
	</Rating.Root>
{/snippet}

<form
	id="rating-form"
	data-testid="form"
	{novalidate}
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit?.(new URLSearchParams(new FormData(event.currentTarget) as never).toString());
	}}
>
	{#if !outside}{@render rating()}{/if}
	<button type="reset" data-testid="reset">Reset</button>
	<button data-testid="submit">Send</button>
</form>
{#if outside}{@render rating()}{/if}
