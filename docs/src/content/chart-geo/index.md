---
title: Chart.Geo
description: Chart.Geo draws your GeoJSON regions with a color for each value — an accessible Svelte choropleth map with keyboard, table and screen reader support.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Geo

`Chart.Geo` makes a choropleth map: each region gets a color for its value. You give the regions as GeoJSON. The package has no map data.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script lang="ts">
	import { Chart } from '@human-kit/ui';
	import { projectionEqualEarth } from '@human-kit/ui/chart/projections/equal-earth';

	let { countries, rates } = $props();
</script>

<Chart.Root data={[]}>
	<Chart.Title>Internet users by country</Chart.Title>
	<Chart.Plot>
		<Chart.Geo
			features={countries}
			projection={projectionEqualEarth}
			value={(country) => rates[country.id]}
			valueLabel="Users"
			valueFormat={{ style: 'percent' }}
		/>
	</Chart.Plot>
	<Chart.ColorLegend />
	<Chart.Tooltip />
	<Chart.DataTable />
</Chart.Root>
```

`features` is a feature collection or its features. The mark draws the polygons, and it leaves out points and lines. The map fills the plot. To show a part of a map, give only the features of that part.

A choropleth shows rates, and not totals. A large region with many people always has a large total, thus divide the value by the area or by the number of people.

## Projections

Each projection has its own subpath, thus a chart includes only the projection that it uses.

| Projection                  | Subpath                       | Use                                                                    |
| --------------------------- | ----------------------------- | ---------------------------------------------------------------------- |
| `projectionEqualEarth`      | `projections/equal-earth`     | The world. It keeps the areas, thus it is the best one for countries.  |
| `projectionAlbers`          | `projections/albers`          | A country or a continent. It keeps the areas.                          |
| `projectionMercator`        | `projections/mercator`        | A city, or a map that looks as most web maps do.                       |
| `projectionEquirectangular` | `projections/equirectangular` | Regions that are already in the units of a plane.                      |

`projectionAlbers` is a function that makes a projection. Give it the `longitude` of the middle of the region, and two `parallels` in the region:

```ts
const projection = projectionAlbers({ longitude: -96, parallels: [29.5, 45.5] });
```

A projection is a function from degrees to a position. Thus you can write a different one, or use one from a map package.

The mark does not cut a polygon at the 180 degree line. GeoJSON files that follow the standard are already cut there.

## Size of the map data

A map with a lot of detail makes a large page. Use a simple version of the map: 100 to 300 kB is usual for the world. The mark leaves out positions that are nearer than half a pixel.

A region that is too small to see is a small circle. A pointer near the circle finds it.

## Keyboard

`ArrowRight` and `ArrowLeft` move to the next or the previous region, in the order of the features. `Home` and `End` move to the first and the last region, and `PageDown` and `PageUp` move ten regions. Sort the features by name, or by value, for an order that a user can predict.

## Accessibility

The name of a region has its name and its value: "Harbor, People per km² 97". A region without a value says "No data" in the language of the chart, and `emptyLabel` changes this text. Such a region is also a focus target, because a user must know that the value is missing.

The name comes from `label`, or from the `name` property. A map with 200 regions is long for a keyboard, thus add `Chart.DataTable`.

## Styles

| Element | Attribute | When |
| --- | --- | --- |
| Group of the mark | `data-mark` | Always. The value is `geo`. |
| Region | `data-step` | The region has a value. It is the step of the color scale, from 0. |
| Region | `--value` | The region has a value. A CSS custom property: the place of the value in the domain, from 0 to 1. |
| Region | `data-empty` | The region has no value. |

```css
[data-mark='geo'] [data-point] {
	color: color-mix(in oklab, blue calc(var(--value, 0) * 100%), white);
	stroke: white;
}
[data-mark='geo'] [data-empty] {
	color: lightgray;
}
```

The regions also have the attributes of all of the points: `data-point`, `data-focused`, `data-focus-visible` and `data-selected`.

## API reference

<ApiReference api={api} />
