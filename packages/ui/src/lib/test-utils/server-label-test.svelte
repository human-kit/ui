<script lang="ts" module>
	/** The components whose root takes its name from a label part in it, and the root element. */
	export const LABELLED = {
		Progress: '[data-progress-root]',
		CheckboxGroup: '[data-checkbox-group-root]',
		RadioGroup: '[data-radio-group-root]',
		Rating: '[data-rating-root]',
		Slider: '[data-slider-root]',
		PinInput: '[data-pin-input-root]',
		ColorPicker: '[data-color-picker-root]',
		Dialog: '[data-dialog-content]',
		Drawer: '[data-drawer-content]'
	} as const;
	export type Labelled = keyof typeof LABELLED;
</script>

<script lang="ts">
	import { CheckboxGroup } from '../checkbox-group/index.js';
	import { ColorPicker } from '../color-picker/index.js';
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import { PinInput } from '../pin-input/index.js';
	import { Progress } from '../progress/index.js';
	import { RadioGroup } from '../radio-group/index.js';
	import { Rating } from '../rating/index.js';
	import { Slider } from '../slider/index.js';

	type Props = {
		name?: Labelled;
		/** The props of each label: none, one or more labels. */
		labels?: { id?: string }[];
		/** The props of the root, such as its own `aria-label`. */
		root?: Record<string, string>;
	};
	let { name = 'Progress', labels = [{}], root = {} }: Props = $props();

	const Label = $derived(
		{
			Progress: Progress.Label,
			CheckboxGroup: CheckboxGroup.Label,
			RadioGroup: RadioGroup.Label,
			Rating: Rating.Label,
			Slider: Slider.Label,
			PinInput: PinInput.Label,
			ColorPicker: ColorPicker.Label,
			Dialog: Dialog.Title,
			Drawer: Drawer.Title
		}[name]
	);
</script>

{#snippet content()}
	{#each labels as label, index (index)}
		<Label {...label} data-testid="label-{index}">Name</Label>
	{/each}
{/snippet}

{#if name === 'Progress'}
	<Progress.Root value={31} {...root}>{@render content()}</Progress.Root>
{:else if name === 'CheckboxGroup'}
	<CheckboxGroup.Root {...root}>{@render content()}</CheckboxGroup.Root>
{:else if name === 'RadioGroup'}
	<RadioGroup.Root {...root}>{@render content()}</RadioGroup.Root>
{:else if name === 'Rating'}
	<Rating.Root {...root}>{@render content()}</Rating.Root>
{:else if name === 'Slider'}
	<Slider.Root value={[31]} {...root}>{@render content()}</Slider.Root>
{:else if name === 'PinInput'}
	<PinInput.Root length={4} {...root}>{@render content()}</PinInput.Root>
{:else if name === 'ColorPicker'}
	<ColorPicker.Root {...root}>{@render content()}</ColorPicker.Root>
{:else if name === 'Dialog'}
	<Dialog.Root open>
		<Dialog.Portal><Dialog.Content {...root}>{@render content()}</Dialog.Content></Dialog.Portal>
	</Dialog.Root>
{:else}
	<Drawer.Root open>
		<Drawer.Portal><Drawer.Content {...root}>{@render content()}</Drawer.Content></Drawer.Portal>
	</Drawer.Root>
{/if}
