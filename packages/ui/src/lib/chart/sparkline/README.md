# Sparkline

## Description

A sparkline is a small chart in one line of text or in one cell. `@human-kit/ui/chart/sparkline` is
a member of the chart family. It gives a component, and a cell renderer with no component for a list
with thousands of cells. You can use it in all places, not only in a grid.

```svelte
<script lang="ts">
	import { Sparkline } from '@human-kit/ui/chart/sparkline';

	type Day = { day: Date; close: number };
	let { history }: { history: Day[] } = $props();
</script>

<Sparkline values={history} x="day" y="close" markers={['min', 'max', 'last']} />
<Sparkline values={[3, 5, 4, 8]} type="column" />
```

`values` are numbers, or objects with a numeric field. The types come from the values. A wrong field
and a field of text do not compile.

## API reference

### Sparkline

Name: `Sparkline`

Description: An SVG image with one path for each part. It has no axis and no legend.

| Prop         | Type                                                  | Default     | Description                                                                          |
| ------------ | ----------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------ |
| `values`     | `readonly P[] \| null \| undefined`                   |             | The points: numbers or objects. `null`, `undefined` and `NaN` are a gap.             |
| `y`          | field of `P`, or `(point, index) => number`           |             | The value of a point, as in `Chart.Root`. Objects need it. Numbers do not have it.   |
| `x`          | field of `P`, or `(point, index) => x`                |             | The name of a point in the tooltip: a text, a number or a date.                      |
| `type`       | `'line' \| 'area' \| 'column' \| 'bar' \| 'win-loss'` | `'line'`    | `column` has vertical bars. `bar` has horizontal bars, one below the other.          |
| `yScale`     | `{ domain?: [number, number]; zero?: boolean }`       |             | The scale of the values. Give the same `domain` to all the cells to compare them.    |
| `baseline`   | `boolean \| number`                                   |             | A line at zero or at a value. The columns, the bars and the area start there.        |
| `markers`    | `('first' \| 'last' \| 'min' \| 'max')[]`             |             | The points to mark.                                                                  |
| `r`          | `number`                                              | `3`         | The radius of a marked or single point, in pixels.                                   |
| `band`       | `[number, number]`                                    |             | A shaded range.                                                                      |
| `width`      | `number`                                              | `'100%'`    | The width in pixels.                                                                 |
| `height`     | `number`                                              | `20`        | The height in pixels.                                                                |
| `yFormat`    | `Intl.NumberFormatOptions \| (value) => string`       |             | The format of the values in the texts, as in `Chart.Root`.                           |
| `xFormat`    | `Intl.DateTimeFormatOptions \| (x) => string`         |             | The format of the names of the points.                                               |
| `locale`     | `string`                                              | the browser | The locale of the values. A Spanish locale gives Spanish texts. Others give English. |
| `messages`   | `Partial<SparklineMessages>`                          |             | Texts that replace the texts of the language.                                        |
| `name`       | `string`                                              |             | The name of the series. It goes before the summary, and into `data-series`.          |
| `aria-label` | `string`                                              | the summary | Replaces the full accessible name.                                                   |
| `tooltip`    | `boolean`                                             | `true`      | Shows a tooltip on hover and on keyboard focus.                                      |
| `focusable`  | `boolean`                                             | `false`     | Lets the sparkline get the focus. In a grid, the cell has the focus.                 |
| `class`      | `string`                                              |             | The CSS class names of the SVG element.                                              |
| `element`    | `SVGSVGElement \| null`                               |             | A bindable reference to the SVG element.                                             |

The other attributes go to the SVG element.

`yScale.zero` extends the scale to zero when there is no `domain`. It is `true` for `column` and
`bar`, unless `baseline` is a number. A value out of the `domain` stays at the end of the scale.

## Cell renderer

A renderer draws in an element with no component. Give it as the `cell` of a column of a grid, or
call it with your own element. A recycled cell keeps its nodes: an update only writes the attributes
that change.

```svelte
<script lang="ts">
	import { sparklineCell, sparklineCellFor } from '@human-kit/ui/chart/sparkline';
	import { Grid } from '@human-kit/ui/grid';

	type Product = { name: string; sales: number[]; history: { close: number }[] };
	let { products }: { products: Product[] } = $props();
</script>

<Grid
	items={products}
	aria-label="Products"
	columns={[
		{ accessorKey: 'sales', cell: sparklineCell({ type: 'area' }) },
		{
			id: 'price',
			cell: sparklineCellFor(products, 'history', {
				y: 'close',
				name: (product) => product.name
			})
		}
	]}
/>
```

- `sparklineCell(options)` reads `value` from the context: an array of numbers.
- `sparklineCellFor(rows, field, options)` reads a field of `row` from the context, with numbers or
  objects. `rows` gives only the types.
- The options are the props of the component, with no `focusable`, `element` and other SVG
  attributes.
- A renderer is `(element, context) => ({ update(context), destroy() })`. The module does not import
  the grid.

## One scale for a column

```ts
const domain = sparklineDomain(
	products.map((product) => product.history),
	'close'
);
```

Give it as `yScale={{ domain }}`. Without it, each sparkline has its own scale. Then you can compare
shapes, but not heights.

## From a cell to a full chart

A sparkline and a chart use the same data with the same names. `values` is `data`, and `x`, `y`,
`yScale`, `xFormat`, `yFormat` and `locale` are the same. This example shows a full chart in a
popover:

```svelte
<script lang="ts">
	import { Chart, Popover } from '@human-kit/ui';
	import { scaleTime } from '@human-kit/ui/chart/scales/time';
	import { Sparkline } from '@human-kit/ui/chart/sparkline';

	type Day = { day: Date; close: number };
	let { name, history }: { name: string; history: Day[] } = $props();

	const yScale = { zero: false };
</script>

<Popover.Root>
	<Popover.Trigger>
		<Sparkline values={history} x="day" y="close" {yScale} {name} width={120} />
	</Popover.Trigger>
	<Popover.Content>
		<Chart.Root
			data={history}
			x="day"
			y="close"
			xScale={{ type: scaleTime }}
			{yScale}
			width={480}
			aria-label="History of {name}"
		>
			<Chart.Plot>
				<Chart.Axis position="bottom" />
				<Chart.Axis position="left" />
				<Chart.Line />
			</Chart.Plot>
			<Chart.Tooltip />
			<Chart.DataTable visibility="screen-reader" />
		</Chart.Root>
	</Popover.Content>
</Popover.Root>
```

- Numbers have no fields. For `Chart.Root`, give `x={(_, index) => index}` and
  `y={(value) => value}`.
- In a grid, give the column `interactive: true`. Then the keyboard can get to the button in the
  cell.
- The chart has the keyboard operation on each point and the data table. A sparkline has one summary.

The two are not the same in these points:

- `Chart.Root` rounds its `yScale` to round ticks (`nice`). A sparkline does not. Give
  `nice: false` to the chart to get the same scale.
- A sparkline keeps the place of a missing value. The band scale of `Chart.Bar` removes a category
  with no value.
- A sparkline has no `series`: one sparkline is one series.

## Styles

A sparkline has the rules of the chart: it sets no color, and each part draws with `currentColor`.
The parts have the `data-*` attributes of the marks of the chart, thus one style sheet gives the two
the same look.

| Element            | Attributes                                                                      |
| ------------------ | ------------------------------------------------------------------------------- |
| the SVG element    | `data-sparkline` (the type), `data-mark`, `data-series`, `data-orientation`     |
| line               | `data-line`                                                                     |
| area               | `data-area`                                                                     |
| columns and bars   | `data-bar`. Below the base, `data-negative="true"`. A tie has `data-tie`.       |
| marked point       | `data-point` and `data-marker` (`first`, `last`, `min` or `max`)                |
| single point       | `data-point` and `data-lone`. It is a value between two gaps.                   |
| base line and band | `data-rule`, `data-band`                                                        |
| tooltip            | `data-tooltip`, `data-tooltip-key`, `data-tooltip-value`, `data-tooltip-series` |

```css
.prices [data-line] {
	stroke-width: 2;
}
.prices [data-area] {
	opacity: 0.2;
}
.prices [data-negative] {
	fill: #c2410c;
}
```

- Without style, an area is solid, as `Chart.Area`.
- The tooltip is in the body of the page. It gets the class names of its SVG element, thus
  `.prices [data-tooltip]` also applies.
- The tooltip has a small default look with no specificity. A rule of the application wins.
- A right-to-left page does not reverse the x axis, as with the chart. To reverse it, add
  `transform: scaleX(-1)` to the SVG element.

## Accessibility

- A sparkline is an image. Its name is a summary: the first value, the last value, the smallest, the
  largest and the trend. A `win-loss` sparkline counts the wins, the losses and the ties.
- The trend comes from a line through all the points, not from the two ends only. A change of less
  than 5% of the range is flat.
- In a grid, the cell that gets the keyboard focus shows the tooltip of its sparkline. `Escape`
  closes it.
- The sparklines add no listener to the cells. One set of listeners is on the document.
- With forced colors, all the parts use the colors of the system. The position of a column shows a
  win or a loss, thus color is not the only signal.
- Nothing moves.

## Why not one chart in each cell

A `Chart.Root` for each cell adds scales, focus control and many nodes. A sparkline uses the paths,
the scale and the field names of the chart. But it has no root and no context, and it has one path for each
part. It is for many small images. Use the chart for one large view.
