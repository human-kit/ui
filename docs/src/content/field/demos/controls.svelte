<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import {
		Button,
		Checkbox,
		DatePicker,
		Field,
		Form,
		LocaleProvider,
		NumberField,
		RadioGroup,
		Select
	} from '@human-kit/ui';

	const rooms = [
		{ id: 'single', label: 'Single room' },
		{ id: 'double', label: 'Double room' }
	];
	const meals = [
		{ value: 'none', label: 'No meals' },
		{ value: 'breakfast', label: 'Breakfast' }
	];
	let result = $state('');

	const labelClass = 'text-sm font-medium text-neutral-900 dark:text-white';
	const errorClass = 'text-sm text-red-600 dark:text-red-400';
	const fieldClass = 'flex flex-col gap-1.5';
	const controlClass =
		'h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-3 text-sm text-neutral-900 outline-none transition-colors duration-100 placeholder:text-neutral-500 focus-within:border-neutral-900 not-focus-within:data-[invalid=true]:border-red-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:placeholder:text-neutral-400 dark:focus-within:border-white dark:not-focus-within:data-[invalid=true]:border-red-400';
	const boxClass =
		'touch-target inline-flex size-5 shrink-0 items-center justify-center border border-neutral-300 bg-white text-white outline-none transition-[color,background-color,border-color,opacity] duration-100 data-[pressed=true]:opacity-60 data-[pressed=true]:duration-0 data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 data-[invalid=true]:border-red-600 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-900 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white dark:data-[invalid=true]:border-red-400 dark:data-[focus-visible=true]:outline-white';
</script>

<LocaleProvider locale="en-US">
	<Form.Root
		onSubmit={({ values }) => void (result = JSON.stringify(values))}
		class="flex w-full max-w-xs flex-col gap-5"
	>
		<Field.Root name="arrival" required class={fieldClass}>
			<Field.Label class={labelClass}>Arrival</Field.Label>
			<DatePicker.Root>
				<DatePicker.Input class="{controlClass} flex items-center px-2.5!">
					{#snippet children(segment)}
						<DatePicker.Segment
							{segment}
							class="px-0.5 tabular-nums outline-none data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400 data-[type=literal]:text-neutral-500 dark:data-[type=literal]:text-neutral-400 data-[focused=true]:bg-neutral-900 data-[focused=true]:text-white dark:data-[focused=true]:bg-white dark:data-[focused=true]:text-neutral-900"
						/>
					{/snippet}
				</DatePicker.Input>
			</DatePicker.Root>
			<Field.Error class={errorClass} />
		</Field.Root>

		<Field.Root name="room" required class={fieldClass}>
			<Field.Label class={labelClass}>Room</Field.Label>
			<Select.Root items={rooms}>
				<Select.Trigger class="{controlClass} flex items-center justify-between text-left">
					<Select.Value
						placeholder="Choose a room"
						class="data-placeholder:text-neutral-500 dark:data-placeholder:text-neutral-400"
					/><span aria-hidden="true">▾</span>
				</Select.Trigger>
				<Select.Popover
					class="mt-1 w-(--trigger-width) border border-neutral-200 bg-white p-1 shadow-md dark:border-neutral-800 dark:bg-neutral-900 origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:opacity-0 data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-starting-style:scale-97 motion-safe:data-ending-style:scale-97"
				>
					<Select.List class="outline-none">
						{#each rooms as room (room.id)}
							<Select.Item
								id={room.id}
								class="flex h-8 cursor-default pointer-coarse:h-10 items-center px-2 text-sm text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 data-[selected=true]:font-medium dark:text-white dark:data-[focused=true]:bg-neutral-800 forced-colors:data-[focused=true]:forced-color-adjust-none forced-colors:data-[focused=true]:bg-[Highlight] forced-colors:data-[focused=true]:text-[HighlightText]"
							>
								{room.label}
							</Select.Item>
						{/each}
					</Select.List>
				</Select.Popover>
			</Select.Root>
			<Field.Error class={errorClass} />
		</Field.Root>

		<Field.Root name="guests" required class={fieldClass}>
			<Field.Label class={labelClass}>Guests</Field.Label>
			<NumberField.Root min={1} max={4}>
				<NumberField.Input class={controlClass} />
			</NumberField.Root>
			<Field.Description class="text-sm text-neutral-500 dark:text-neutral-400">
				One to four.
			</Field.Description>
			<Field.Error class={errorClass} />
		</Field.Root>

		<Field.Root name="meals" required class={fieldClass}>
			<Field.Label class={labelClass}>Meals</Field.Label>
			<RadioGroup.Root class="flex flex-col gap-1">
				{#each meals as meal (meal.value)}
					<div
						class="flex min-h-8 items-center pointer-coarse:min-h-10 gap-2 text-sm text-neutral-900 dark:text-white"
					>
						<RadioGroup.Item
							id="meal-{meal.value}"
							value={meal.value}
							class="{boxClass} rounded-full"
						>
							<RadioGroup.Indicator class="size-2 rounded-full bg-white dark:bg-neutral-900" />
						</RadioGroup.Item>
						<label for="meal-{meal.value}">{meal.label}</label>
					</div>
				{/each}
			</RadioGroup.Root>
			<Field.Error class={errorClass} />
		</Field.Root>

		<Field.Root name="rules" required messages={{ valueMissing: 'Accept the house rules.' }}>
			<div class="flex min-h-8 items-center pointer-coarse:min-h-10 gap-2">
				<Checkbox.Root class={boxClass}>
					<Checkbox.Indicator class="contents"><CheckIcon class="size-4" /></Checkbox.Indicator>
				</Checkbox.Root>
				<Field.Label class="text-sm text-neutral-900 dark:text-white">
					I accept the house rules
				</Field.Label>
			</div>
			<Field.Error class={errorClass} />
		</Field.Root>

		<Button.Root
			type="submit"
			class="h-8 pointer-coarse:h-10 border border-neutral-900 bg-neutral-900 px-4 text-sm text-white outline-none transition-colors duration-100 data-[pressed=true]:duration-0 data-[hovered=true]:bg-neutral-700 data-[pressed=true]:bg-neutral-600 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 data-[focus-visible=true]:outline-solid data-[pending=true]:opacity-60 dark:border-white dark:bg-white dark:text-neutral-900 dark:data-[hovered=true]:bg-neutral-200 dark:data-[pressed=true]:bg-neutral-300 dark:data-[focus-visible=true]:outline-white"
			>Book</Button.Root
		>
		<output class="text-xs break-words text-neutral-500 dark:text-neutral-400">{result}</output>
	</Form.Root>
</LocaleProvider>
