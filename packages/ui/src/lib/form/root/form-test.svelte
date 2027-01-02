<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { Checkbox } from '../../checkbox/index.js';
	import { CheckboxGroup } from '../../checkbox-group/index.js';
	import { Field } from '../../field/index.js';
	import type { FieldRootProps } from '../../field/index.js';
	import Input from '../../input/index.js';
	import LocaleProvider from '../../locale-provider/index.js';
	import { NumberField } from '../../numberfield/index.js';
	import { Select } from '../../select/index.js';
	import { Form } from '../index.js';

	let {
		locale = 'en-US',
		validateEmail,
		emailError,
		rows = [],
		outside = false,
		fieldsetDisabled = false,
		...props
	}: ComponentProps<typeof Form.Root> & {
		locale?: string;
		validateEmail?: FieldRootProps['validate'];
		emailError?: string;
		rows?: string[];
		outside?: boolean;
		fieldsetDisabled?: boolean;
	} = $props();

	const plans = [
		{ id: 'free', name: 'Free' },
		{ id: 'team', name: 'Team' }
	];
</script>

<LocaleProvider {locale}>
	<Form.Root {...props} data-testid="form">
		{#snippet children(form)}
			<Form.Error data-testid="form-error" />

			<Field.Root
				name="email"
				required
				validate={validateEmail}
				error={emailError}
				data-testid="email"
			>
				<Field.Label>Email</Field.Label>
				<Input type="email" />
				<Field.Description>For the receipt</Field.Description>
				<Field.Error data-testid="email-error" />
			</Field.Root>

			<Field.Root name="plan" required data-testid="plan">
				<Field.Label>Plan</Field.Label>
				<Select.Root items={plans}>
					<Select.Trigger data-testid="plan-trigger">
						<Select.Value placeholder="Choose" />
					</Select.Trigger>
					<Select.Popover>
						<Select.List>
							{#each plans as plan (plan.id)}
								<Select.Item id={plan.id}>{plan.name}</Select.Item>
							{/each}
						</Select.List>
					</Select.Popover>
				</Select.Root>
				<Field.Error data-testid="plan-error" />
			</Field.Root>

			<Field.Root name="seats" data-testid="seats">
				<Field.Label>Seats</Field.Label>
				<NumberField.Root min={2} allowOutOfRange><NumberField.Input /></NumberField.Root>
				<Field.Error data-testid="seats-error" />
			</Field.Root>

			<Field.Root
				name="terms"
				required
				messages={{ valueMissing: 'Accept the terms' }}
				data-testid="terms"
			>
				<Checkbox.Root style="display:inline-block;width:20px;height:20px" />
				<Field.Label>Terms</Field.Label>
				<Field.Error data-testid="terms-error" />
			</Field.Root>

			{#each rows as row, index (row)}
				<Field.Root name="items[{index}].sku" data-testid="row-{row}">
					<Field.Label>SKU {row}</Field.Label>
					<Input defaultValue={row} />
					<Field.Error data-testid="row-{row}-error" />
				</Field.Root>
			{/each}

			{#if fieldsetDisabled}
				<fieldset disabled>
					<Field.Root name="colors" required>
						<Field.Label>Colors</Field.Label>
						<CheckboxGroup.Root><CheckboxGroup.Item value="red" /></CheckboxGroup.Root>
						<Field.Error data-testid="colors-error" />
					</Field.Root>
				</fieldset>
			{/if}

			{#if outside}<input aria-label="Outside" name="outside" required />{/if}

			<button name="intent" value="save" disabled={form.submitting}>Save</button>
			<button formnovalidate name="intent" value="draft">Draft</button>
			<button type="reset">Reset</button>
			<output data-testid="state">
				{form.submitting ? 'submitting' : form.validating ? 'validating' : 'idle'}
			</output>
		{/snippet}
	</Form.Root>
</LocaleProvider>
