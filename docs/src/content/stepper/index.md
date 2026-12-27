---
title: Stepper
description: A wizard with a list of steps and one panel for each step, with sync and async validation, linear or free navigation, optional steps, progress, and support for forms.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Validation from './demos/validation.svelte';
	import validationSource from './demos/validation.svelte?highlight';
	import Vertical from './demos/vertical.svelte';
	import verticalSource from './demos/vertical.svelte?highlight';
	import api from './api.json';
</script>

# Stepper

`Stepper` divides a long task into steps, such as a registration or an order. It shows one step at a time, and where the user is.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Stepper.List` has one `Stepper.Item` for each step. A `Stepper.Content` with the same `value` is the panel of that step.

```svelte
<script>
	import { Stepper } from '@human-kit/ui';
</script>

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

`Stepper.Next` and `Stepper.Previous` have a text in the language of `LocaleProvider`, or in English without it. In the last step, the text of `Stepper.Next` is `Finish`.

## Checks

`Stepper.Next` first uses the native checks of the fields in the panel, such as `required` and `type="email"`. Then it calls `validate` of the item. Return `false` or a message to keep the user in the step.

To show the message of a field in your own place, call `preventDefault()` in its `invalid` event. The stepper gives the focus to the field.

The second click of a double click does not check the step that the first click opened, and does not complete the last step.

`validate` can be async. While it has no answer, the stepper is pending and `Stepper.Next` does not react. If the user goes back, the `signal` stops the check. After the answer, the stepper does the native checks again, because the user can change a field in that time.

<Demo source={validationSource}><Validation /></Demo>

The snippet of `Stepper.Root` gets the message in `error`. For an error that comes later, for example from the server, set `invalid` on the item.

## Navigation

By default, the user must complete each step before the next one. The triggers go only to the steps that the user can open. With `linear={false}`, the triggers go to each step at once, and only `Stepper.Next` checks a step.

- `optional`: the user can go past the step. `skip` of the snippet does that with no check. In the last step, `skip` completes the step.
- `disabled`: the user cannot open the step, and `Stepper.Next` goes past it.

After a move, the stepper scrolls to the start of the new step if it is not in view. For a header that stays on the screen, set `scroll-margin-top` on `Stepper.Content` (on `Stepper.Item` in a vertical list), or `scroll-padding-top` on the page.

With many steps on a phone, let the list scroll sideways (`overflow-x: auto`). The stepper keeps the current step in view in it.

A step can come, go or move at any time. If the current step goes away, the step that takes its place opens.

### Going back

In a linear stepper, a step depends on the ones before it. When the user goes back, the step that opens and the steps after it are to do again:

- They leave `completed`. Thus no step after the current one has the `completed` state.
- After the end, `isComplete` becomes false, and the last step calls `onComplete` again.
- The fields keep their text, and the triggers still go to each step that the user reached.

To show a later step as completed, set it in `completed` yourself. With `linear={false}`, the steps do not depend on each other, and each one stays completed.

## The end

`Stepper.Next` in the last step completes it and calls `onComplete`. Then each step has `data-state="completed"`, the root has `data-complete`, and `isComplete` of the snippet is true. Use `isComplete` to show the result: it goes away when the user goes back. The last step stays the current value. Thus its panel stays on the page while the form waits for its answer.

To start in that state, give the last step as `value` and all of the steps in `completed`. If no step has the `value`, no step is current and no panel shows.

## Vertical

In a vertical list, put each `Stepper.Content` in its item.

<Demo source={verticalSource}><Vertical /></Demo>

## Forms

Put the stepper in one `<form>`. Each panel that the user opened stays in the page, thus the form sends the fields of all the steps.

- `Enter` in a text field goes to the next step. So does the action key of a phone keyboard. Without a form, the two do nothing.
- `Stepper.Next` in the last step submits the form.
- A form reset goes back to the first step.

When a field in a different step is not correct, `Finish` opens that step, gives the focus to the field and shows its message.

## Control from outside

Use `bind:value` for the current step and `bind:completed` for the completed steps. `onChange` runs before each change, and `details.cancel()` stops it. The snippet of `Stepper.Root` has `next`, `previous`, `skip`, `goTo` and `reset`, and the state of the stepper.

## Styles

- `Stepper.Item`, `Stepper.Trigger` and `Stepper.Indicator` show `data-state`: `upcoming`, `current` or `completed`. They also show `data-invalid`, as `Stepper.Content` does.
- `Stepper.Item` shows `data-completed`, `data-optional`, `data-disabled` and `data-pending`.
- `Stepper.Separator` shows `data-state="completed"` when the user is after its step. With `linear={false}`, it shows it when its step is completed.
- `Stepper.Content` shows `data-starting-style` and `data-ending-style` for a CSS transition. For a keyframe animation, it shows `data-entering` while it comes in and `data-exiting` while it goes out. `data-direction` is `next` or `previous`. The panel that goes out stays visible until its CSS transition or animation ends. Next to the new panel, it is out of the layout, thus it does not move the page. In a vertical list, it stays in its item.
- The server HTML has the final state of each step, `--stepper-progress` and the number of steps. You do not have to give that number.
- `--stepper-progress` on the root is the part of the steps that is complete, as a percentage.

## Keyboard

- `Tab`: goes to the next trigger, field or button.
- `Left Arrow` and `Right Arrow`: go to a different trigger. In a vertical list, they are `Up Arrow` and `Down Arrow`.
- `Home` and `End`: go to the first and the last trigger.
- `Enter` or `Space` on a trigger: opens its step.

## Accessibility

- The steps are an ordered list with a name. The trigger of the current step has `aria-current="step"`.
- The description of a trigger tells if its step is completed, optional or has an error. The color is not the only sign.
- After `Stepper.Next` or `Stepper.Previous`, the focus goes to the new panel. Set `focusTarget="field"` for its first field.
- The component announces the new step, for example `Step 2 of 3`, and the message of `validate`.

- Without a `Stepper.Trigger`, the item has the `aria-current="step"` and the text of the state.

### Texts

The texts are in the language of `LocaleProvider`, or in English without it. Use `getText` for different ones, or for a different language. It gets `{ key, value, index, count }`. Return a string to use it, `null` for no text, and `undefined` for the default text.

```svelte
<Stepper.Root
	getText={({ key, index, count }) =>
		key === 'step' ? `Question ${index + 1} of ${count}` : undefined}
>
	…
</Stepper.Root>
```

- `completed`, `invalid` and `optional`: the state of a step.
- `step`: the announcement after a move.
- `all-completed`: the announcement at the end.
- `failed`: the message when `validate` returns `false`.

## API reference

<ApiReference api={api} />
