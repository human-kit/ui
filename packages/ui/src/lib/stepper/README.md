# Stepper

## Description

A wizard: a list of steps, one panel for each step, and buttons that go to the next step and to the step before. It checks a step before the user goes forward.

## Anatomy

```svelte
<Stepper.Root>
	<Stepper.List>
		<Stepper.Item value="account">
			<Stepper.Trigger>
				<Stepper.Indicator />
				<Stepper.Title>Account</Stepper.Title>
				<Stepper.Description>Your email</Stepper.Description>
			</Stepper.Trigger>
			<Stepper.Separator />
		</Stepper.Item>
	</Stepper.List>
	<Stepper.Content value="account">…</Stepper.Content>
	<Stepper.Previous />
	<Stepper.Next />
</Stepper.Root>
```

## Usage guidelines

- Give the same `value` to a `Stepper.Item` and to its `Stepper.Content`.
- Put the checks of a step in the native attributes of its fields, and the rest in `validate` of the item. `validate` can be async.
- With `linear={false}`, the user can open each step at once.
- Put the stepper in one `<form>` to send the fields of all the steps. `Stepper.Next` submits the form in the last step.
- At the end, each step has `data-state="completed"`, and the last step stays the current value.
- When the user goes back in a linear stepper, the step that opens and the steps after it leave `completed`. The triggers still go to each step that the user reached.
- A `Stepper.Content` can be in its item, for a vertical stepper.
- The snippet of `Stepper.Root` has the state (`index`, `count`, `progress`, `error`, `isPending`) and the functions (`next`, `previous`, `skip`, `goTo`, `reset`).

## Accessibility

- The steps are an ordered list. The trigger of the current step has `aria-current="step"`. Without a trigger, the item has it.
- The description of a trigger tells if its step is completed, optional or has an error.
- `Tab` goes through the triggers. The arrow keys, `Home` and `End` also move between them, and they follow the direction of the text.
- After `Stepper.Next` or `Stepper.Previous`, the focus goes to the new panel. After a press on a trigger, it stays on the trigger.
- The component announces the new step and the message of a check, in the language of `LocaleProvider`, or in English without it. `getText` changes these texts.
