<script lang="ts">
	import { Checkbox } from '../index.js';
	import { CheckboxGroup } from '../../checkbox-group/index.js';
	import { Dialog } from '../../dialog/index.js';
	import ListBox from '../../listbox/index.js';

	type Props = {
		/** Where the checkbox is, and what the form has. */
		variant:
			'button' | 'disabled-button' | 'one-text' | 'two-texts' | 'group' | 'dialog' | 'listbox';
		onSubmitted?: () => void;
	};
	let { variant, onSubmitted }: Props = $props();

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		onSubmitted?.();
	}
</script>

{#snippet fields()}
	{#if variant === 'one-text'}
		<input type="text" aria-label="Name" />
	{:else if variant === 'two-texts'}
		<input type="text" aria-label="Name" />
		<input type="text" aria-label="Email" />
	{/if}
{/snippet}

{#snippet submit()}
	{#if variant === 'disabled-button'}
		<button type="submit" disabled>Submit</button>
	{:else if variant !== 'one-text' && variant !== 'two-texts'}
		<button type="submit">Submit</button>
	{/if}
{/snippet}

{#if variant === 'group'}
	<form onsubmit={handleSubmit}>
		<CheckboxGroup.Root name="colors" aria-label="Colors">
			<Checkbox.Root value="red" aria-label="Red" />
			<Checkbox.Root value="green" aria-label="Green" />
		</CheckboxGroup.Root>
		{@render submit()}
	</form>
{:else if variant === 'dialog'}
	<Dialog.Root defaultOpen>
		<Dialog.Portal>
			<Dialog.Content>
				<Dialog.Title>Terms</Dialog.Title>
				<form onsubmit={handleSubmit}>
					<Checkbox.Root name="terms" aria-label="Accept terms" />
					<button type="submit">Submit</button>
				</form>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if variant === 'listbox'}
	<form onsubmit={handleSubmit}>
		<ListBox.Root selectionMode="multiple" aria-label="Rows">
			<ListBox.Item id="one" textValue="One">
				<Checkbox.Root name="one" aria-label="Pick one" />
				One
			</ListBox.Item>
		</ListBox.Root>
		<button type="submit">Submit</button>
	</form>
{:else}
	<form onsubmit={handleSubmit}>
		<Checkbox.Root name="terms" aria-label="Accept terms" />
		{@render fields()}
		{@render submit()}
	</form>
{/if}
