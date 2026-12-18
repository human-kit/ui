---
title: Shimmer
description: The status of work in progress, such as Thinking or Searching, as a polite live region with a sweep of light that your CSS draws, labels that cycle, and an elapsed time that a screen reader hears once.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Status from './demos/status.svelte';
	import statusSource from './demos/status.svelte?highlight';
	import Layered from './demos/layered.svelte';
	import layeredSource from './demos/layered.svelte?highlight';
	import api from './api.json';
</script>

# Shimmer

`Shimmer` shows the status of work in progress, such as "Thinking" or "Searching". A sweep of light moves over the text while the work runs. The component has no styles: your CSS draws the sweep, and the component gives it the state and the time.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`Shimmer.Root` is the `role="status"` live region. It holds the state of the run, and it shows the state in data attributes on each part.

`Shimmer.Text` is the text that the sweep moves over. `Shimmer.Status` shows labels one after the other. `Shimmer.Elapsed` shows the time of the run.

```svelte
<script>
	import { Shimmer } from '@human-kit/ui';
</script>

<Shimmer.Root active={thinking}>
	<Shimmer.Text>{thinking ? 'Thinking' : 'Thought for'}</Shimmer.Text>
	<Shimmer.Elapsed />
</Shimmer.Root>
```

## The sweep

The sweep is CSS only. A usual sweep is a gradient on the text with `background-clip: text`, which an animation moves. Use these hooks:

- `--shimmer-duration` on the root is the time of one pass. Set it with the `duration` prop, in milliseconds. The default is 2000.
- `data-active` is on each part while the work runs.
- `data-settled` is on each part when the sweep is at rest. Stop the animation on it.
- `data-reduced-motion` is on each part when the user asks for less motion.

Set `active={false}` when the work stops. The sweep then ends its pass before `data-settled` comes, thus it does not stop in the middle of the text. Without a running CSS animation, `data-settled` comes at once.

## Labels

`Shimmer.Status` shows the labels of `labels` one after the other. Each label stays for `interval` milliseconds, 3000 by default. After the last label, it goes back to the first. Give `loop={false}` to keep the last label.

<Demo source={statusSource}><Status /></Demo>

The cycle stops while the work does not run, and the current label stays. A new run starts again from the first label. `data-text` and `data-index` show the label and its position.

## Elapsed time

`Shimmer.Elapsed` counts the seconds of the run, and it keeps its last value when the work stops. The default text is `12s`, `1m 5s` or `1h 2m`. Give `format` for a different text, or `children` for a different content.

The count starts when `active` comes on. Give `startedAt` for a run that started before the component, and `endedAt` too for a run that ended before the page loaded.

## A copy of the text

`Shimmer.Text` copies its text to `data-text`. A style can then draw the text again in a pseudo-element, and move the sweep over the copy only. Write `content: attr(data-text) / ""`: the empty text after the slash keeps the copy away from the screen reader.

<Demo source={layeredSource}><Layered /></Demo>

## Usage guidelines

- Stop the sweep on `data-reduced-motion`, or in a `prefers-reduced-motion` media query.
- Put `aria-busy="true"` on the region that the work fills, such as the message. Do not put it on the root.
- Keep one shimmer for one task. Two live regions that change at the same time make a screen reader read both.
- Use `Shimmer.Status` for labels that show activity. When the labels tell real steps of the work, change the text of `Shimmer.Text` from your state.

## Accessibility

- `Shimmer.Root` is `role="status"` with `aria-live="polite"` and `aria-atomic="true"`. A screen reader reads a change of the text once, and the focus stays where it is.
- The sweep changes nothing in the page, thus it makes no announcement.
- `Shimmer.Status` changes its text once per label, thus the screen reader reads each label once.
- The cycle of `Shimmer.Status` stops when the user asks for less motion. Text that changes again and again without an end is a distraction.
- `Shimmer.Elapsed` is `aria-hidden` while it counts, thus a screen reader does not hear a new value each second. When the count stops, it comes back, and the live region reads the text once, for example "Thought for 12s".
- The root sets no `aria-busy`. A screen reader can hold the changes of a busy live region until it is not busy, and then the labels would not be read.
- The root takes no focus.

## API reference

<ApiReference api={api} />
