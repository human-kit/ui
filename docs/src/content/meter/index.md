---
title: Meter
description: A value in a known range, such as the disk in use or the strength of a password, with a status from its low, high and best values, a localized text, segments, and the meter role.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Password from './demos/password.svelte';
	import passwordSource from './demos/password.svelte?highlight';
	import Gauge from './demos/gauge.svelte';
	import gaugeSource from './demos/gauge.svelte?highlight';
	import api from './api.json';
</script>

# Meter

`Meter` shows a value in a known range, such as the disk in use or the strength of a password. It tells how good the value is, and a screen reader reads its name and its value.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Meter.Root` is the `role="meter"` element. It holds the numbers, and it gives them to the parts in it.

`Meter.Label` names the meter. `Meter.Track` is the full range, and `Meter.Indicator` fills it from `min` to the value. `Meter.Value` shows the value as text.

```svelte
<script>
	import { Meter } from '@human-kit/ui';
</script>

<Meter.Root value={212} max={512} low={384} high={461} optimum={0}>
	<Meter.Label>Documents</Meter.Label>
	<Meter.Value />
	<Meter.Track>
		<Meter.Indicator />
	</Meter.Track>
</Meter.Root>
```

## Status

`low` and `high` divide the range into three parts. `optimum` is the best value, and the part that holds it is the best part. Every part of the component gets the status as `data-status`:

- `optimum`: the value is in the best part.
- `suboptimum`: the value is in the part next to the best one.
- `critical`: the value is at the other end of the range.

For a disk, less is better: give `optimum={0}`. For a score, more is better: give the `max` value. Without `optimum`, the best value is the middle of the range. The rules are the ones of the HTML `<meter>` element.

Without `low`, `high` and `optimum`, no value is better than another one. The meter then has no status and no `data-status`.

## Segments

`Meter.Segment` is a piece of the track, from one value to another one. Use segments in place of the indicator. Your layout gives them their place, such as a flex track with a gap.

<Demo source={passwordSource}><Password /></Demo>

A segment gets `data-filled` when the value reaches its end. It gets `data-partial` while the value is in it. The CSS variable `--meter-segment-percent` then tells how much of it to fill, for a gradient.

## Format

Without `format`, the text of the value is the position in the range as a percentage. Give the options of `Intl.NumberFormat` to show the value itself, in a unit. The text follows the locale of `LocaleProvider`.

`Meter.Value` shows that text. Give it children to shape the text: they get the formatted value, the value and the status. Give `getValueText` to shape the text that a screen reader gets.

## A shape of your own

The root sets the CSS variable `--meter-percent`, such as `41%`, and every element in it inherits the variable. Use it for a shape that is not a bar, such as a ring from a gradient, or for a marker on the track:

```css
.ring {
	background: conic-gradient(currentColor var(--meter-percent), transparent 0);
}

.marker {
	position: absolute;
	inset-inline-start: var(--meter-percent);
}
```

For a shape that needs the number, such as the gauge below, read `percent` and `status` from `bind:context`. The root stays the meter, thus the screen reader gets the same name and numbers.

<Demo source={gaugeSource}><Gauge /></Demo>

## Usage guidelines

- Give the meter a name with `Meter.Label`, or with `aria-label` on the root.
- Use a meter for a measurement. For a task that moves to its end, use [Progress](/docs/progress).
- Do not use a meter for a value with no known limit, such as a weight.
- Tell the status in words too. A color alone does not reach a user who cannot see it. Use `getValueText` for the screen reader, and the children of `Meter.Value` for the page.

## Accessibility

- `Meter.Root` has `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`.
- `Meter.Label` writes `aria-labelledby` on the meter. The server HTML has it too. An `aria-labelledby` that you give stands.
- `Meter.Value` is `aria-hidden`. The meter already gives the value to the screen reader, and a second copy would read twice.
- A value change makes no announcement. When a change is important, tell it in a live region of your own.
- The meter takes no focus.
- The indicator fills from the start edge of the text direction: a right-to-left page fills from the right.

## API reference

<ApiReference api={api} />
