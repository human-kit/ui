---
title: Rating
description: A form field for a score on a small scale, with whole or half items, a preview that follows the pointer, the keyboard of a radio group, and a hidden input for the form.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Half from './demos/half.svelte';
	import halfSource from './demos/half.svelte?highlight';
	import ReadOnly from './demos/readonly.svelte';
	import readOnlySource from './demos/readonly.svelte?highlight';
	import api from './api.json';
</script>

# Rating

`Rating` is a form field with a score on a small scale, for example five stars. The user answers with a press on an item, or with the arrows. The value follows the pointer before the press, thus the reader sees the answer of a press before it.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Rating.Root` holds the value and the keyboard. `Rating.Item` is one item of the scale, and you give one for each item of `count`. `Rating.Label` names the field, and `Rating.Output` shows the value as text.

```svelte
<script>
	import { Rating } from '@human-kit/ui';
</script>

<Rating.Root name="quality">
	<Rating.Label>Quality</Rating.Label>
	<Rating.Output />
	{#each { length: 5 } as _, index (index)}
		<Rating.Item />
	{/each}
</Rating.Root>
```

## Value

Use `bind:value` to give the root your state. Use `value` with `onChange` and `controlledValue` to hold the state yourself. The root then reports each change, and it does not write `value` back. Thus you can refuse a change.

Use `defaultValue` when the root holds its own state. The default is 0, which is no score.

`onChange` runs on each change. `onChangeEnd` runs when a sequence of changes ends: at the release of a key, and at the release of a press on the items. A held key reports one end, at its release, and so does a drag.

`allowClear` is on. A tap on the item of the value puts the value back to 0, at the release. A drag from that item moves the value and does not clear it. `Delete` and `Backspace` also clear the value. Set it to `false` for a field that must hold a score after the first press.

## Drag

A press on an item starts a drag. Move a finger, a pen or the mouse across the items, and the value follows the pointer until the release. Past the last item the value is the count. Past the first item the value is 0, or the first step when `allowClear` is off. A drag reports `onChange` on each change, as a slider drag does.

The root and the items have `touch-action: none`. Thus a swipe on the rating does not scroll the page or go back to the page before. The root also stops the text selection and the menu of a long press. A disabled or read-only rating does not set these rules, thus a swipe on it scrolls the page.

The root and each item show `data-dragging` from the press to the release. Use it to show that the rating has the pointer.

During a drag, each item also carries `--rating-item-proximity`, from 0 to 1. The item under the pointer has 1, the items next to it have 0.5, and the items two items away have 0. The value changes smoothly while the pointer moves, thus a scale from it gives a dock-style magnification. A finger covers the item under it, and the larger items around the finger stay visible. In the demos on this page, the star under the pointer becomes 1.35 times larger.

The root sets the property at the press, thus a tap also sets it for a short time. The demos do not make the stars grow at a tap. A gate in the CSS multiplies the scale, and the gate opens 150 ms after the press. A tap ends before that time. During a drag the scale has no transition, thus the stars follow the pointer at once:

```svelte
<div class="stars">
	<Rating.Item>
		<span class="star"><StarIcon /></span>
	</Rating.Item>
</div>

<style>
	@property --rating-gate {
		syntax: '<number>';
		inherits: true;
		initial-value: 0;
	}

	.stars {
		--rating-gate: 0;
		transition: --rating-gate 100ms ease-out;
	}

	:global([data-rating-root][data-dragging]) .stars {
		--rating-gate: 1;
		transition: --rating-gate 150ms ease-out 150ms;
	}

	.star {
		scale: calc(1 + var(--rating-item-proximity, 0) * 0.35 * var(--rating-gate));
		transform-origin: bottom;
		transition: scale 100ms ease-out;
	}

	:global([data-rating-root][data-dragging]) .star {
		transition: none;
	}
</style>
```

Put the scale on an element in the item, not on the item. The root measures the items to find the value under the pointer, and a scale on the item changes that measure. The root does not set the property on a hover without a press, or when there is no drag.

## Two shapes, one component

With a precision of 1 the root is a radio group, and each item is a radio with its own name. That is what a screen reader reads best: each value is one item, and the focus follows the value.

With a smaller precision the root is a slider, with `aria-valuenow` and `aria-valuetext`. A radio group cannot say 3.5. The root is the one tab stop then, and the items are decoration.

The keyboard is the same in the two shapes. The arrows step by the precision, `Home` goes to the first item, and `End` goes to the last one. The horizontal arrows follow the text direction.

## Half items

Give `precision={0.5}`. A press on the left half of an item gives the half, and a press on the right half gives the whole item. The value that follows the pointer does the same.

<Demo source={halfSource}><Half /></Demo>

## Style

Each item carries `--rating-item-fill`, from 0 to 1: 0 for an empty item, 0.5 for a half one, and 1 for a full one. A shape over the item with `width: calc(var(--rating-item-fill) * 100%)` gives you the half star, and no second element is necessary.

During a drag each item also carries `--rating-item-proximity`, from 0 to 1, for a dock-style magnification. The "Drag" section shows how to use it.

The root carries `--rating-value`, `--rating-display-value` and `--rating-count`. `--rating-display-value` is the value under the pointer, thus your CSS can answer the pointer without a state of its own.

Each item shows its state in `data-selected`, `data-highlighted`, `data-partial`, `data-dragging`, `data-focused` and `data-focus-visible`.

## A score that is only to read

`readonly` keeps the items in the tab order and stops each change. Use it for the score of somebody else, for example in a list of reviews. Give `getValueText` a text that says whose score it is.

<Demo source={readOnlySource}><ReadOnly /></Demo>

## Forms

Give `name` for the value of the field. The root renders a hidden input with the value as a number, and a `<form>` reset takes the first value back. `invalid` marks the value as wrong.

With `required`, the form refuses a submit while the value is 0. The browser shows its message, and the focus goes to the rating. A disabled or read-only rating does not refuse the form.

## API reference

<ApiReference api={api} />
