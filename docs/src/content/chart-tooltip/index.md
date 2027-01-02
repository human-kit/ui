---
title: Chart.Tooltip
description: Chart.Tooltip shows the values of the hovered or keyboard-focused point of a Svelte chart, without a second announcement for screen readers.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Custom from './demos/custom.svelte';
	import customSource from './demos/custom.svelte?highlight';
	import Row from './demos/row.svelte';
	import rowSource from './demos/row.svelte?highlight';
	import api from './api.json';
</script>

# Tooltip

`Chart.Tooltip` shows the values of one point in a box near the point. It opens on the point under the pointer, and on the point that has the keyboard focus.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<Chart.Root data={rows} x="day" y="price">
	<Chart.Plot>
		<Chart.Line />
	</Chart.Plot>
	<Chart.Tooltip />
</Chart.Root>
```

The tooltip is HTML, thus it goes in `Chart.Root` and not in `Chart.Plot`. It makes a `<div>` with `position: absolute`. The root is its containing block.

## Open and close

- The pointer opens the tooltip on the nearest point, when the point is less than 40 pixels from the pointer.
- A dot or a point of a line comes before a bar or a slice under it. For that, it must be less than 8 pixels from the pointer.
- The slices of an arc mark open the tooltip up to 12 pixels around them. The rest of the hole opens none.
- On a touch screen, a finger that slides to the side goes through the points. One that slides up or down scrolls the page. For a chart in a box that scrolls to the side, give `style="touch-action: auto"` to `Chart.Plot`.
- On a touch screen, a tap opens the tooltip on the nearest point. The tooltip stays when the finger lifts. A tap out of the plot closes it, and a finger that scrolls the page also closes it.
- The keyboard focus opens the tooltip on the focused point. A focus from a pointer press does not open it.
- When a key moves the focus, the tooltip goes to the focused point. It comes back to the pointer when the pointer moves.
- `Escape` closes the tooltip, also when the focus is not in the chart. In a dialog, the first `Escape` closes the tooltip and the next one closes the dialog.
- After `Escape`, the tooltip stays closed while the pointer is at the same point. It opens at another point, or when the pointer leaves the point and comes back.

## All of the series at one x

With `mode="x"`, the tooltip shows all of the series at the x value that is nearest to the pointer. Use it for lines and areas: the user compares the series, and does not have to be near a line.

<Demo source={rowSource}><Row /></Demo>

- The pointer can be at any height in the plot. A vertical rule shows the x value.
- The box has the row of the data table for that x value. The series are in the order of the legend, which is also the order of a stack from the top down. A series without a value there is not in the box.
- The box is beside the rule, at the top of the plot. It does not move until the pointer comes to another x value.
- The keyboard focus shows the row of the focused point, and the line of its series has `data-active`.
- A click selects the point nearest to the pointer, within 40 pixels. The pointer does not change `focused`.
- Bars have no rule: the box is beside the column. For horizontal bars, it goes along the categories.

A mark without a common x value, as `Chart.Dot` and `Chart.Arc`, shows the nearest point in the two modes.

The rule is behind the lines and their points, and over the fills of the areas.

## Position

The tooltip is above the point, and its middle is at the x position of the point. `offset` is the distance between the two, in pixels.

All of the tooltip stays visible. It stays in the window, in each ancestor whose `overflow` is not `visible`, and in the width of the figure. Near an edge, it does this:

1. It moves along the edge.
2. Without room above the point, it goes to the nearest side with room: below, right or left. It does not cover the point, and for a bar it does not cover the bar.
3. It stays on that side while it has room there. Thus it does not jump when the pointer moves along points near the limit.
4. Without room on any side, it goes to the side where it covers the least of the point.

On a touch screen, the tooltip also stays away from the finger.

A tooltip wider than the figure can go past the edges of the figure. It continues to stay in the window and in the ancestors that cut it.

With `follow`, the tooltip moves along with the pointer, at the height of the point under the pointer. Use it for a large mark, as a long bar, whose position can be far from the pointer. The point that has the keyboard focus keeps its tooltip at the point. A tooltip that follows the pointer can go past the edges of the figure, but not past the ancestors that cut it.

## Content of your own

Without children, the tooltip shows the category or the x value, then the name of the series and the value. Give `children` to replace this content. The snippet receives the point and its values as text, in the formats of the chart.

<Demo source={customSource}><Custom /></Demo>

`point.datum` is the row. The tooltip does not know the type of your data, thus give the type to the row in the snippet.

With `mode="x"`, `points` has the points of all of the series, each with its `text`, and `point` is the nearest one.

## Accessibility

- The tooltip has `aria-hidden="true"`. A screen reader reads the name of the focused point, and the tooltip does not say it a second time.
- The tooltip never contains a control, and it never takes the focus. Do not put a link or a button in it.
- A value is never available only in the tooltip. Put the same information in the name of the points or in the data table.

## Styles

```css
.chart [data-tooltip] {
	padding: 0.25rem 0.5rem;
	border-radius: 4px;
	background: #111827;
	color: white;
	white-space: nowrap;
}
```

| Element             | Attribute             | Value                                |
| ------------------- | --------------------- | ------------------------------------ |
| Box                 | `data-tooltip`        | Empty.                               |
| Box                 | `data-series`         | The name of the series of the point. |
| Line of the x value | `data-tooltip-key`    | Empty.                               |
| Line of the value   | `data-tooltip-value`  | Empty.                               |
| Name of the series  | `data-tooltip-series` | Empty.                               |
| Rule of the x value | `data-tooltip-rule`   | Empty. Only with `mode="x"`.         |

The three attributes of the lines and the name are on the default content only.

With `mode="x"`, there is one line of a value for each series. Each line has `data-series`, and `data-active` when its point has the keyboard focus. It starts with an empty `data-swatch`, as the items of the legend do, thus the same CSS gives it the color of the series. The box itself has no `data-series`.

### Animation

The box has `data-entering` while it opens and `data-exiting` while it closes. It is centred with the `translate` property, thus an animation of `transform` does not move it away from its place. Give them a CSS animation: the box goes after the animation of `data-exiting` ends. Without an animation, it goes at once.

```css
@keyframes tooltip-in {
	from {
		opacity: 0;
	}
}

@keyframes tooltip-out {
	to {
		opacity: 0;
	}
}

.chart [data-tooltip][data-entering] {
	animation: tooltip-in 100ms;
}

.chart [data-tooltip][data-exiting] {
	animation: tooltip-out 80ms;
}
```

## API reference

<ApiReference api={api} />
