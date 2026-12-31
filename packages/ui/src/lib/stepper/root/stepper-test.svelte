<script lang="ts" module>
	import type { StepperValidate, StepperValue } from './context.svelte.js';

	export type TestStep = {
		value: StepperValue;
		title?: string;
		description?: string;
		disabled?: boolean;
		optional?: boolean;
		invalid?: boolean;
		validate?: StepperValidate;
		/** Puts a required text field in the panel. */
		field?: boolean;
	};

	const DEFAULT_STEPS: TestStep[] = [
		{ value: 'account', title: 'Account', description: 'Your email' },
		{ value: 'plan', title: 'Plan' },
		{ value: 'review', title: 'Review' }
	];
</script>

<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import * as Stepper from '../index.parts.js';

	let {
		root = {},
		steps = DEFAULT_STEPS,
		value = $bindable(),
		completed = $bindable(),
		inForm = false,
		forceMount = false,
		display = false,
		inItem = false,
		panelClass,
		againAtEnd = false,
		listClass,
		dir = 'ltr',
		onsubmit,
		onreset
	}: {
		root?: ComponentProps<typeof Stepper.Root>;
		steps?: TestStep[];
		value?: StepperValue;
		completed?: StepperValue[];
		inForm?: boolean;
		forceMount?: boolean;
		/** Renders the list with no triggers. */
		display?: boolean;
		/** Puts each panel in its item. */
		inItem?: boolean;
		panelClass?: string;
		/** A reset button that is in the page only at the end. */
		againAtEnd?: boolean;
		listClass?: string;
		dir?: 'ltr' | 'rtl';
		onsubmit?: (event: SubmitEvent) => void;
		onreset?: (event: Event) => void;
	} = $props();
</script>

{#snippet panel(value: StepperValue, title?: string, field?: boolean)}
	<Stepper.Content {value} {forceMount} class={panelClass}>
		Panel {title ?? value}
		{#if field}<input name={String(value)} aria-label="Field {title ?? value}" required />{/if}
	</Stepper.Content>
{/snippet}

{#snippet stepper()}
	<Stepper.Root {...root} bind:value bind:completed>
		{#snippet children(state)}
			<!-- A step that is complete has a different indicator: it does not change the height. -->
			<Stepper.List class={listClass} style="height: 80px">
				{#each steps as { value, title, description, field, ...step } (value)}
					<Stepper.Item {value} {...step}>
						{#if display}
							<Stepper.Title>{title ?? value}</Stepper.Title>
						{:else}
							<Stepper.Trigger>
								<Stepper.Indicator />
								<Stepper.Title>{title ?? value}</Stepper.Title>
								{#if description}<Stepper.Description>{description}</Stepper.Description>{/if}
							</Stepper.Trigger>
						{/if}
						<Stepper.Separator />
						{#if inItem}{@render panel(value, title, field)}{/if}
					</Stepper.Item>
				{/each}
			</Stepper.List>
			{#each steps as { value, title, field } (value)}
				{#if !inItem}{@render panel(value, title, field)}{/if}
			{/each}
			<Stepper.Previous />
			<Stepper.Next />
			<button type="button" onclick={() => state.skip()}>Skip</button>
			<button type="button" onclick={() => state.reset()}>Start again</button>
			<button type="button" onclick={() => state.goTo('review')}>Go to review</button>
			{#if againAtEnd && state.isComplete}
				<button type="button" onclick={() => state.reset()}>Again</button>
			{/if}
			<p data-testid="state">
				{state.index + 1}/{state.count}
				{Math.round(state.progress)}% {state.isFirst ? 'first' : ''}{state.isLast
					? 'last'
					: ''}{state.isPending ? 'pending' : ''}{state.isComplete ? 'complete' : ''}
			</p>
			<p data-testid="error">{state.error}</p>
		{/snippet}
	</Stepper.Root>
{/snippet}

<div {dir}>
	{#if inForm}
		<form {onsubmit} {onreset} aria-label="Order">
			{@render stepper()}
			<button type="submit">Send</button>
			<button type="reset">Reset the form</button>
		</form>
	{:else}
		{@render stepper()}
	{/if}
</div>

<style>
	:global(.moving-panel:is([data-entering], [data-exiting])) {
		animation: moving-panel 150ms;
	}
	:global(.tall-panel) {
		box-sizing: content-box;
		height: 80px;
		margin: 12px 20px;
		padding: 5px;
	}
	:global(.long-panel) {
		height: 1500px;
	}
	:global(.anchored-panel) {
		scroll-margin-top: 60px;
	}
	:global(.narrow-list) {
		display: flex;
		width: 250px;
		overflow-x: auto;
	}
	:global(.narrow-list > li) {
		flex: 0 0 100px;
	}
	@keyframes -global-moving-panel {
		from {
			opacity: 0.5;
		}
	}
</style>
