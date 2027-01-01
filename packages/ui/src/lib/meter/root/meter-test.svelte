<script lang="ts">
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';
	import { Meter } from '../index.js';
	import type { MeterContext, MeterRootProps } from '../index.js';

	type Props = Partial<Omit<MeterRootProps, 'children' | 'element' | 'context'>> & {
		locale?: string;
		label?: string | null;
		secondLabel?: string;
		labelId?: string;
		segments?: number;
		customValue?: boolean;
	};

	let {
		value = 31,
		locale,
		label = 'Disk in use',
		secondLabel,
		labelId,
		segments = 0,
		customValue = false,
		...rest
	}: Props = $props();

	let context = $state<MeterContext>();
	let element = $state<HTMLDivElement | null>();
</script>

{#snippet meter()}
	<Meter.Root {value} {...rest} bind:context bind:element data-testid="meter">
		{#if label !== null}
			<Meter.Label id={labelId} data-testid="label">{label}</Meter.Label>
		{/if}
		{#if secondLabel}
			<Meter.Label data-testid="label-2">{secondLabel}</Meter.Label>
		{/if}
		{#if customValue}
			<Meter.Value data-testid="value">
				{#snippet children({ value, formattedValue, status })}
					{value}, {formattedValue}, {status}
				{/snippet}
			</Meter.Value>
		{:else}
			<Meter.Value data-testid="value" />
		{/if}
		<Meter.Track data-testid="track" style="width: 200px; height: 8px;">
			{#if segments}
				{#each { length: segments }, index (index)}
					<Meter.Segment from={index} to={index + 1} data-testid="segment-{index}" />
				{/each}
			{:else}
				<Meter.Indicator id="fill" data-testid="indicator" />
			{/if}
		</Meter.Track>
	</Meter.Root>
{/snippet}

{#if locale}
	<LocaleProvider {locale}>{@render meter()}</LocaleProvider>
{:else}
	{@render meter()}
{/if}

<!-- One expression: the tests read the exact text, and a new line between values changes it. -->
<output data-testid="context">
	{[context?.percent, context?.status, context?.valueText, element?.dataset.testid].join(' ')}
</output>
