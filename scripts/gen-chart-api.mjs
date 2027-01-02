/**
 * Writes the `api.json` of each docs page of the charts from the code: the props and
 * their JSDoc from the `*Props` types, and the defaults from the `$props()` of each part.
 *
 * Run it with `pnpm docs:api` after a change to a prop. The files are committed,
 * and the docs read them through `<ApiReference>`. CI runs it with `--check`.
 *
 * `gen-api.mjs` does not fit the charts: it makes one page for each folder of the
 * library, and here the parts of one folder are on many pages, with types that a prop or
 * a snippet gives. A mark also gets its point attributes from a spread. Thus the parts
 * of each page, the part descriptions and the data attributes are written below, and
 * only the props come from the code.
 */
import { existsSync, readdirSync } from 'node:fs';
import { Node, Project } from 'ts-morph';
import { apiFile, content, library, pathOf, read, saveApis } from './api-file.mjs';

const lib = pathOf(library, 'chart');

const project = new Project({ skipAddingFilesFromTsConfig: true });
const sources = ['types.ts', 'root/context.ts', 'scales/types.ts'].map((file) =>
	project.addSourceFileAtPath(pathOf(lib, file))
);

/** The attributes that each point of a mark gets from the root. */
const POINT = [
	['data-point', 'On each point: a circle, a rect for a bar, or a path for a dot or a slice.'],
	['data-focused', 'On the point that has the focus.'],
	['data-focus-visible', 'On the focused point, when the focus came from the keyboard.'],
	['data-selected', 'On the selected point. The point also has `aria-current="true"`.']
];

/** A part of a page: a component, or a type that a prop or a snippet gives. */
const PAGES = {
	chart: [
		{
			name: 'Root',
			type: 'ChartRootProps',
			file: 'root/chart-root.svelte',
			element: 'figure',
			description:
				'The chart. It makes a `<figure>`, holds the data and the scales, and controls the focus and the selection of the points.',
			dataAttributes: [
				['data-chart', 'Always on the root.'],
				['data-focus-within', 'When a point of the chart has the focus.'],
				['data-focus-visible', 'When the focused point shows the focus ring.']
			]
		},
		{
			name: 'Title',
			type: 'ChartTitleProps',
			file: 'title/chart-title.svelte',
			element: 'figcaption',
			description:
				'The title. It makes a `<figcaption>`, and it gives the chart its accessible name.',
			dataAttributes: []
		},
		{
			name: 'Plot',
			type: 'ChartPlotProps',
			file: 'plot/chart-plot.svelte',
			element: 'svg',
			description:
				'The plot. It makes the `<svg>` that holds the marks and the guides, and it has the keyboard handlers.',
			dataAttributes: [['data-plot', 'Always on the SVG element.']]
		},
		{
			name: 'ChartPoint',
			type: 'ChartPoint',
			description: 'A point, as `focused`, `selected` and `onSelect` give it.',
			dataAttributes: []
		}
	],
	'chart-line': [
		{
			name: 'Line',
			type: 'ChartLineProps',
			file: 'line/chart-line.svelte',
			description: 'A line mark. It makes one `<path>` per series, and one circle per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `line`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-line', 'On the path of each series.'],
				...POINT
			]
		}
	],
	'chart-area': [
		{
			name: 'Area',
			type: 'ChartAreaProps',
			file: 'area/chart-area.svelte',
			description:
				'An area mark. It makes one filled `<path>` and one line per series. The points show only when they have the focus.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `area`.'],
				['data-stacked', 'On the group of the mark, when `stacked` is `true`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-area', 'On the filled path of each series.'],
				['data-line', 'On the top line of each series.'],
				...POINT
			]
		}
	],
	'chart-bar': [
		{
			name: 'Bar',
			type: 'ChartBarProps',
			file: 'bar/chart-bar.svelte',
			description: 'A bar mark. It makes one `<rect>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `bar`.'],
				['data-layout', 'On the group of the mark: `grouped` or `stacked`.'],
				['data-orientation', 'On the group of the mark: `vertical` or `horizontal`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-bar', 'On each bar.'],
				['data-negative', 'On a bar with a value below zero.'],
				...POINT
			]
		}
	],
	'chart-dot': [
		{
			name: 'Dot',
			type: 'ChartDotProps',
			file: 'dot/chart-dot.svelte',
			description: 'A dot mark. It makes one `<path>` per row, in the shape of its series.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `dot`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-symbol', 'On the group of each series. The value is the name of the shape.'],
				...POINT
			]
		}
	],
	'chart-arc': [
		{
			name: 'Arc',
			type: 'ChartArcProps',
			file: 'arc/chart-arc.svelte',
			description:
				'An arc mark for pie and donut charts. It makes one `<path>` per row, a slice of a circle.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `arc`.'],
				['data-series', 'On the group of the series. The value is the name of the series.'],
				['data-category', 'On each slice and each label. The value is the x value of the row.'],
				['data-arc-labels', 'On the group of the labels.'],
				['data-arc-label', 'On each label.'],
				...POINT
			]
		}
	],
	'chart-cell': [
		{
			name: 'Cell',
			type: 'ChartCellProps',
			file: 'cell/chart-cell.svelte',
			description:
				'A cell mark for heatmaps. It makes one `<path>` per row, in the band of its x value and its y value.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `cell`.'],
				['data-row', 'On the group of each row of cells.'],
				[
					'data-step',
					'On each cell and each label. The value is the index of the step of the value.'
				],
				['data-cell-labels', 'On the group of the labels.'],
				['data-cell-label', 'On each label.'],
				...POINT
			]
		},
		{
			name: 'ColorLegend',
			type: 'ChartColorLegendProps',
			file: 'color-legend/chart-color-legend.svelte',
			element: 'ul',
			description:
				'A list of the steps of the color scale. It makes a `<ul>` with one item per step.',
			dataAttributes: [
				['data-color-legend', 'On the list.'],
				['data-legend-item', 'On each item.'],
				['data-step', 'On each item. The value is the index of the step.'],
				['data-swatch', 'On the element at the start of an item without children.']
			]
		},
		{
			name: 'ChartColorStep',
			type: 'ChartColorStep',
			description: 'A step, as the children snippet of the legend receives it.',
			dataAttributes: []
		}
	],
	'chart-interval': [
		{
			name: 'Interval',
			type: 'ChartIntervalProps',
			file: 'interval/chart-interval.svelte',
			description:
				'A mark for error bars and confidence bands. It makes one `<path>` per series, for the points of a different mark.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `interval`.'],
				['data-shape', 'On the group of the mark: `bar` or `area`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-interval', 'On the path of each series.']
			]
		}
	],
	'chart-span': [
		{
			name: 'Span',
			type: 'ChartSpanProps',
			file: 'span/chart-span.svelte',
			description: 'A mark for bars between two values. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `span`.'],
				['data-orientation', 'On the group of the mark: `vertical` or `horizontal`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-direction', 'On each span: `up`, `down` or `same`.'],
				['data-category', 'On each span with a `category`.'],
				['data-connectors', 'On the path of the connectors.'],
				...POINT
			]
		}
	],
	'chart-box': [
		{
			name: 'Box',
			type: 'ChartBoxProps',
			file: 'box/chart-box.svelte',
			description: 'A mark for box plots. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `box`.'],
				['data-orientation', 'On the group of the mark: `vertical` or `horizontal`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				...POINT
			]
		},
		{
			name: 'ChartBoxSummary',
			type: 'ChartBoxSummary',
			description: 'The numbers of a box. `boxes` makes them, or the data already has them.',
			dataAttributes: []
		}
	],
	'chart-violin': [
		{
			name: 'Violin',
			type: 'ChartViolinProps',
			file: 'violin/chart-violin.svelte',
			description: 'A mark for violin plots. It makes one `<path>` per category.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `violin`.'],
				['data-orientation', 'On the group of the mark: `vertical` or `horizontal`.'],
				['data-side', 'On the group of the mark: `both`, `start` or `end`.'],
				...POINT
			]
		},
		{
			name: 'ChartViolinLabels',
			type: 'ChartViolinLabels',
			description: 'The names of the numbers in the name of a violin.',
			dataAttributes: []
		}
	],
	'chart-candlestick': [
		{
			name: 'Candlestick',
			type: 'ChartCandlestickProps',
			file: 'candlestick/chart-candlestick.svelte',
			description:
				'A mark for the first, the highest, the lowest and the last value of a period. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `candlestick`.'],
				['data-shape', 'On the group of the mark: `candle` or `ohlc`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-direction', 'On each candle: `up`, `down` or `same`.'],
				...POINT
			]
		}
	],
	'chart-bubble': [
		{
			name: 'Bubble',
			type: 'ChartBubbleProps',
			file: 'bubble/chart-bubble.svelte',
			description: 'A mark for dots with a size. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `bubble`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				...POINT
			]
		}
	],
	'chart-radar': [
		{
			name: 'Radar',
			type: 'ChartRadarProps',
			file: 'radar/chart-radar.svelte',
			description:
				'A mark for categories around a center. It makes one line per series and one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `radar`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-radar-line', 'On the shape of each series.'],
				['data-radar-grid', 'On the group of the grid.'],
				['data-ring', 'On each ring of the grid.'],
				['data-spokes', 'On the path of the lines from the center.'],
				['data-radar-labels', 'On the group of the names of the categories.'],
				...POINT
			]
		}
	],
	'chart-radial-bar': [
		{
			name: 'RadialBar',
			type: 'ChartRadialBarProps',
			file: 'radial-bar/chart-radial-bar.svelte',
			description:
				'A mark for bars around a center, and for gauges. It makes one `<path>` per row, and one for the tracks.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `radial-bar`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-category', 'On each bar and each name. The value is the category.'],
				['data-track', 'On the path behind the bars.'],
				['data-radial-labels', 'On the group of the names of the categories.'],
				...POINT
			]
		}
	],
	'chart-funnel': [
		{
			name: 'Funnel',
			type: 'ChartFunnelProps',
			file: 'funnel/chart-funnel.svelte',
			description: 'A mark for the stages of a process. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `funnel`.'],
				['data-shape', 'On the group of the mark: `taper` or `bar`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-category', 'On each stage and each label. The value is the category.'],
				['data-funnel-labels', 'On the group of the labels.'],
				...POINT
			]
		}
	],
	'chart-sankey': [
		{
			name: 'Sankey',
			type: 'ChartSankeyProps',
			file: 'sankey/chart-sankey.svelte',
			description:
				'A mark for the flow between nodes. It makes one `<path>` per row, and one per node.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `sankey`.'],
				['data-links', 'On the group of the links.'],
				['data-nodes', 'On the group of the nodes.'],
				[
					'data-category',
					'On each node, link and label. A link has the name of the node at its start.'
				],
				['data-node-labels', 'On the group of the labels.'],
				...POINT
			]
		},
		{
			name: 'ChartFlowNode',
			type: 'ChartFlowNode',
			description: 'A node, as the `labels` function receives it.',
			dataAttributes: []
		}
	],
	'chart-lollipop': [
		{
			name: 'Lollipop',
			type: 'ChartLollipopProps',
			file: 'lollipop/chart-lollipop.svelte',
			description:
				'A mark for a value of each category: a point at the value, on a stem. It makes one `<path>` per row, and one path for the stems of a series.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `lollipop`.'],
				['data-orientation', 'On the group of the mark: `vertical` or `horizontal`.'],
				['data-stem', 'On the group of the mark: `zero` or `range`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-symbol', 'On the group of each series. The value is the shape of its points.'],
				[
					'data-stems',
					'On the path of the stems. With `stem="range"`, one path in the first series has all of them.'
				],
				...POINT
			]
		}
	],
	'chart-hexbin': [
		{
			name: 'Hexbin',
			type: 'ChartHexbinProps',
			file: 'hexbin/chart-hexbin.svelte',
			description:
				'A mark for many rows with two values. It puts the rows in hexagons, and it makes one `<path>` for each hexagon with a row in it.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `hexbin`.'],
				['data-row', 'On the group of each row of the grid.'],
				['data-step', 'On each hexagon. The value is the step of the color scale, from 0.'],
				[
					'--value',
					'On each hexagon. A CSS custom property with the place of the number of rows in the domain, from 0 to 1.'
				],
				...POINT
			]
		}
	],
	'chart-contour': [
		{
			name: 'Contour',
			type: 'ChartContourProps',
			file: 'contour/chart-contour.svelte',
			description:
				'A mark for the density of many rows with two values. It makes one `<path>` for each share of the rows, in each series.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `contour`.'],
				['data-series', 'On the group of each series. The value is the name of the series.'],
				['data-step', 'On each region. The value is its place, from 0 for the largest region.'],
				[
					'--value',
					'On each region. A CSS custom property from 0 for the largest region to 1: it is 1 less the share.'
				],
				...POINT
			]
		}
	],
	'chart-polar-area': [
		{
			name: 'PolarArea',
			type: 'ChartPolarAreaProps',
			file: 'polar-area/chart-polar-area.svelte',
			description:
				'A mark for categories around a center, with an area for each value. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `polar-area`.'],
				['data-series', 'On the group of a series. The series has a name.'],
				['data-category', 'On the slice. The value is its category as text.'],
				['data-polar-grid', 'On the group of the grid. `grid` is `true`.'],
				['data-ring', 'On the ring. One for each tick of y.'],
				['data-polar-labels', 'On the group of the names. `labels` is `true`.'],
				...POINT
			]
		}
	],
	'chart-stream': [
		{
			name: 'Stream',
			type: 'ChartStreamProps',
			file: 'stream/chart-stream.svelte',
			description:
				'A mark for the size of many series over time, with one layer for each series. It makes one `<path>` per row, and one path for each layer.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `stream`.'],
				['data-offset', 'On the group of the mark. The value is `wiggle` or `center`.'],
				['data-series', 'On the group of a series. The series has a name.'],
				['data-stream-layer', 'On the layer. One for each series.'],
				...POINT
			]
		}
	],
	'chart-waffle': [
		{
			name: 'Waffle',
			type: 'ChartWaffleProps',
			file: 'waffle/chart-waffle.svelte',
			description:
				'A mark for the parts of a whole, as cells of a grid. It makes one `<path>` per row, with all of the cells of the row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `waffle`.'],
				['data-series', 'On the group of the series. The series has a name.'],
				['data-category', 'On the part. The value is its category as text.'],
				...POINT
			]
		}
	],
	'chart-mosaic': [
		{
			name: 'Mosaic',
			type: 'ChartMosaicProps',
			file: 'mosaic/chart-mosaic.svelte',
			description:
				'A mark for the parts of a whole on two categories. The width and the height of a part are both data. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `mosaic`.'],
				['data-series', 'On the group of a series. The series has a name.'],
				['data-mosaic-labels', 'On the group of the names. `labels` is `true`.'],
				...POINT
			]
		}
	],
	'chart-parallel': [
		{
			name: 'Parallel',
			type: 'ChartParallelProps',
			file: 'parallel/chart-parallel.svelte',
			description:
				'A mark for rows with many values, with one axis for each value. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `parallel`.'],
				['data-series', 'On the group of a series. The series has a name.'],
				['data-parallel-axes', 'On the group of the axes. Always.'],
				['data-parallel-axis', 'On the line of an axis. Always.'],
				['data-parallel-label', 'On the name of an axis. Always.'],
				['data-parallel-tick', 'On the values at the ends of an axis. Two for each axis.'],
				...POINT
			]
		}
	],
	'chart-geo': [
		{
			name: 'Geo',
			type: 'ChartGeoProps',
			file: 'geo/chart-geo.svelte',
			description:
				'A mark for the values of the regions of a map. It makes one `<path>` for each GeoJSON feature with a surface.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `geo`.'],
				[
					'data-step',
					'On the region. The region has a value. It is the step of the color scale, from 0.'
				],
				[
					'--value',
					'On the region. The region has a value. A CSS custom property: the place of the value in the domain, from 0 to 1.'
				],
				['data-empty', 'On the region. The region has no value.'],
				...POINT
			]
		}
	],
	'chart-icicle': [
		{
			name: 'Icicle',
			type: 'ChartIcicleProps',
			file: 'icicle/chart-icicle.svelte',
			description:
				'A mark for the levels of a hierarchy, as rows of tiles. It makes one `<path>` per node.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `icicle`.'],
				['data-orientation', 'On the group of the mark. The value is `horizontal` or `vertical`.'],
				['data-category', 'On the node. The value is the name of its top level node.'],
				['data-depth', 'On the node. The value is its level, from 0.'],
				['data-icicle-labels', 'On the group of the labels. `labels` is not `false`.'],
				...POINT
			]
		}
	],
	'chart-pack': [
		{
			name: 'Pack',
			type: 'ChartPackProps',
			file: 'pack/chart-pack.svelte',
			description: 'A mark for a hierarchy, as circles in circles. It makes one `<path>` per node.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `pack`.'],
				['data-category', 'On the circle. The value is the name of its top level node.'],
				['data-depth', 'On the circle. The value is its level, from 0.'],
				['data-pack-labels', 'On the group of the labels. `labels` is not `false`.'],
				...POINT
			]
		}
	],
	'chart-tree': [
		{
			name: 'Tree',
			type: 'ChartTreeProps',
			file: 'tree/chart-tree.svelte',
			description:
				'A mark for the nodes of a hierarchy and the links between them. It makes one `<path>` per node, and one path for the links of each branch.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `tree`.'],
				['data-orientation', 'On the group of the mark. The value is `horizontal` or `vertical`.'],
				['data-category', 'On the node. The value is the name of its top level node.'],
				['data-depth', 'On the node. The value is its level, from 0.'],
				[
					'data-tree-links',
					'On the group of the links. Each path has the `data-category` of its branch.'
				],
				['data-tree-labels', 'On the group of the labels. `labels` is not `false`.'],
				...POINT
			]
		}
	],
	'chart-beeswarm': [
		{
			name: 'Beeswarm',
			type: 'ChartBeeswarmProps',
			file: 'beeswarm/chart-beeswarm.svelte',
			description:
				'A mark for each value of some categories, without one point over another. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `beeswarm`.'],
				['data-orientation', 'On the group of the mark. The value is `vertical` or `horizontal`.'],
				['data-series', 'On the group of a series. The series has a name.'],
				['data-symbol', 'On the group of a series. The name of its shape.'],
				...POINT
			]
		}
	],
	'chart-chord': [
		{
			name: 'Chord',
			type: 'ChartChordProps',
			file: 'chord/chart-chord.svelte',
			description:
				'A mark for the flow between the nodes of a circle. It makes one `<path>` per row, and one per node.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `chord`.'],
				['data-links', 'On the group of the links.'],
				['data-nodes', 'On the group of the nodes.'],
				[
					'data-category',
					'On each node, link and label. A link has the name of the node at its start.'
				],
				['data-node-labels', 'On the group of the labels.'],
				...POINT
			]
		},
		{
			name: 'ChartChordNode',
			type: 'ChartChordNode',
			description: 'A node, as the `labels` function receives it.',
			dataAttributes: []
		}
	],
	'chart-treemap': [
		{
			name: 'Treemap',
			type: 'ChartTreemapProps',
			file: 'treemap/chart-treemap.svelte',
			description: 'A mark for a hierarchy, with tiles in tiles. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `treemap`.'],
				[
					'data-category',
					'On each node and each label. The value is the name of its top level node.'
				],
				['data-depth', 'On each node and each label. The top level has the depth 0.'],
				['data-tile-labels', 'On the group of the labels.'],
				['data-tile-label', 'On each label. The value is `parent` or `leaf`.'],
				...POINT
			]
		}
	],
	'chart-sunburst': [
		{
			name: 'Sunburst',
			type: 'ChartSunburstProps',
			file: 'sunburst/chart-sunburst.svelte',
			description:
				'A mark for a hierarchy, with one ring per level. It makes one `<path>` per row.',
			dataAttributes: [
				['data-mark', 'On the group of the mark. The value is `sunburst`.'],
				[
					'data-category',
					'On each node and each label. The value is the name of its top level node.'
				],
				['data-depth', 'On each node and each label. The top level has the depth 0.'],
				['data-slice-labels', 'On the group of the labels.'],
				['data-slice-label', 'On each label.'],
				...POINT
			]
		}
	],
	'chart-rule': [
		{
			name: 'Rule',
			type: 'ChartRuleProps',
			file: 'rule/chart-rule.svelte',
			description:
				'A rule: a line across the plot at a fixed value. It makes a `<g>` with a `<line>`, a `<text>` and a `<desc>`.',
			dataAttributes: [
				['data-rule', 'On the group of the rule.'],
				['data-axis', 'On the group of the rule. The value is the `axis`.']
			]
		}
	],
	'chart-axis-and-grid': [
		{
			name: 'Axis',
			type: 'ChartAxisProps',
			file: 'axis/chart-axis.svelte',
			description: 'The ticks, the tick labels and the label of one axis.',
			dataAttributes: [
				['data-axis', 'On the group of the axis. The value is the `position`.'],
				['data-axis-line', 'On the line along the plot.'],
				['data-tick', 'On the group of each tick: its line and its label.'],
				['data-axis-label', 'On the text of the `label`.']
			]
		},
		{
			name: 'Grid',
			type: 'ChartGridProps',
			file: 'grid/chart-grid.svelte',
			description: 'The grid lines of one axis, one line at each tick.',
			dataAttributes: [['data-grid', 'On the group of the lines. The value is the `axis`.']]
		}
	],
	'chart-legend': [
		{
			name: 'Legend',
			type: 'ChartLegendProps',
			file: 'legend/chart-legend.svelte',
			element: 'ul',
			description: 'A list of the series of the chart. It makes a `<ul>` with one item per series.',
			dataAttributes: [
				['data-legend', 'On the list.'],
				['data-legend-item', 'On each item.'],
				['data-series', 'On each item of a series. The value is the name of the series.'],
				[
					'data-category',
					'On each item of an arc mark, in place of `data-series`. The value is the category.'
				],
				[
					'data-symbol',
					'On each item of a series with a shape. The value is the name of the shape.'
				],
				[
					'data-swatch',
					'On the element at the start of an item without children. It holds an SVG of the shape of a series with a shape.'
				]
			]
		}
	],
	'chart-tooltip': [
		{
			name: 'Tooltip',
			type: 'ChartTooltipProps',
			file: 'tooltip/chart-tooltip.svelte',
			element: 'div',
			description:
				'A box near the point under the pointer, or near the point that has the keyboard focus.',
			dataAttributes: [
				['data-tooltip', 'On the box.'],
				[
					'data-series',
					'On the box. The value is the name of the series of the point. With `mode="x"`, on the line of each series.'
				],
				['data-tooltip-key', 'On the line with the category or the x value.'],
				['data-tooltip-value', 'On the line with the series and the value.'],
				['data-tooltip-series', 'On the name of the series.'],
				['data-active', 'With `mode="x"`, on the line of the point that has the keyboard focus.'],
				['data-swatch', 'With `mode="x"`, on the empty box before the name of a series.'],
				[
					'data-tooltip-rule',
					'With `mode="x"`, on the vertical line at the x value. It is in the plot, not in the box.'
				]
			]
		},
		{
			name: 'ChartTooltipState',
			type: 'ChartTooltipState',
			description: 'The value that the children snippet receives.',
			dataAttributes: []
		},
		{
			name: 'ChartTooltipPoint',
			type: 'ChartTooltipPoint',
			description: 'One item of `points` in the value that the children snippet receives.',
			dataAttributes: []
		}
	],
	'chart-data-table': [
		{
			name: 'DataTable',
			type: 'ChartDataTableProps',
			file: 'data-table/chart-data-table.svelte',
			element: 'table',
			description:
				'A `<table>` with all of the values of the chart: one row per category or x value, and one column per series.',
			dataAttributes: [
				['data-data-table', 'On the table.'],
				['data-visibility', 'On the table: `visible` or `screen-reader`.'],
				['data-rule', 'On the row of each rule, in the `<tfoot>`.'],
				[
					'data-selected',
					'On the cell of the selected point, or on the row of a selected dot or slice.'
				]
			]
		}
	],
	'chart-scales': [
		{
			name: 'ScaleOptions',
			type: 'ScaleOptions',
			description: 'The value of the `xScale` and `yScale` props of `Chart.Root`.',
			dataAttributes: []
		},
		{
			name: 'Scale',
			type: 'Scale',
			description: 'The function that a scale type makes. It maps a value to a position in pixels.',
			dataAttributes: []
		}
	]
};

function findType(name) {
	for (const source of sources) {
		const found = source.getTypeAlias(name) ?? source.getInterface(name);
		if (found) return found;
	}
	return undefined;
}

/** The members of a union of prop sets. They are optional, also without a question token. */
const optional = new WeakSet();

/** The members that a type declares, with the `Omit` of a local type resolved. */
function members(typeNode, excluded = new Set()) {
	if (Node.isParenthesizedTypeNode(typeNode)) return members(typeNode.getTypeNode(), excluded);
	if (Node.isTypeLiteral(typeNode)) {
		return typeNode.getMembers().filter((m) => !excluded.has(memberName(m)));
	}
	if (Node.isIntersectionTypeNode(typeNode)) {
		return typeNode.getTypeNodes().flatMap((node) => members(node, excluded));
	}
	// A union of prop sets: the largest set lists all of the props, and each one is optional,
	// because another set of the union does without it.
	if (Node.isUnionTypeNode(typeNode)) {
		const sets = typeNode.getTypeNodes().map((node) => members(node, excluded));
		const largest = sets.reduce((a, b) => (b.length > a.length ? b : a), []);
		for (const member of largest) optional.add(member);
		return largest;
	}
	if (Node.isTypeReference(typeNode)) {
		const name = typeNode.getTypeName().getText();
		const args = typeNode.getTypeArguments();
		if (name === 'Omit' && args.length === 2) {
			const keys = new Set(excluded);
			const keyNodes = Node.isUnionTypeNode(args[1]) ? args[1].getTypeNodes() : [args[1]];
			for (const key of keyNodes) keys.add(key.getText().replace(/^['"]|['"]$/g, ''));
			return members(args[0], keys);
		}
		// Only a type of this package has props to list. The attributes of an HTML
		// element are the note under the table.
		const local = findType(name);
		if (local && Node.isTypeAliasDeclaration(local)) return members(local.getTypeNode(), excluded);
		if (local) return local.getMembers().filter((m) => !excluded.has(memberName(m)));
		if (/^(HTML|SVG)\w*Attributes$/.test(name)) return [];
	}
	throw new Error(`cannot read the type ${typeNode.getText()}`);
}

function memberName(member) {
	return Node.isCallSignatureDeclaration(member)
		? ''
		: member.getName().replace(/^['"]|['"]$/g, '');
}

/** The default of each prop, from the destructure of `$props()` in the component. */
function defaults(file) {
	if (!file) return new Map();
	const script = read(pathOf(lib, file)).match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '';
	const virtual = project.createSourceFile('virtual.ts', script, { overwrite: true });
	const out = new Map();
	const declarations = virtual
		.getVariableDeclarations()
		.filter((declaration) => declaration.getInitializer()?.getText().includes('$props()'));
	if (!declarations.length) throw new Error(`${file}: no $props()`);
	for (const declaration of declarations) {
		const binding = declaration.getNameNode();
		if (!Node.isObjectBindingPattern(binding)) continue;
		for (const element of binding.getElements()) {
			const name = (element.getPropertyNameNode() ?? element.getNameNode())
				.getText()
				.replace(/^['"]|['"]$/g, '');
			let value = element.getInitializer()?.getText();
			if (value === undefined) continue;
			const bindable = value.match(/^\$bindable(?:<[^>]*>)?\((.*)\)$/s);
			if (bindable) {
				if (!bindable[1].trim()) continue;
				value = bindable[1].trim();
			}
			if (value === "''") continue;
			out.set(name, value);
		}
	}
	return out;
}

function prop(member, defaultValues) {
	const docs = member.getJsDocs().at(-1);
	const description = docs?.getDescription().trim() ?? '';
	let type;
	if (Node.isMethodSignature(member)) {
		const params = member
			.getParameters()
			.map((p) => p.getText())
			.join(', ');
		type = `(${params}) => ${member.getReturnTypeNode()?.getText() ?? 'void'}`;
	} else {
		type = member.getTypeNode()?.getText() ?? 'unknown';
	}
	const name = memberName(member);
	return {
		name,
		type: type.replace(/\s+/g, ' '),
		required: !member.hasQuestionToken() && !optional.has(member),
		default: defaultValues.get(name) ?? null,
		description: description.replace(/\r\n/g, '\n')
	};
}

// A part that is on no page, or a page that is not in the list, has no table.
const files = new Set(Object.values(PAGES).flatMap((parts) => parts.map(({ file }) => file)));
const index = project.addSourceFileAtPath(pathOf(lib, 'index.parts.ts'));
for (const declaration of index.getExportDeclarations()) {
	const file = declaration.getModuleSpecifierValue().replace('./', '');
	if (!files.has(file)) throw new Error(`no page has the part of ${file}`);
}
for (const page of readdirSync(content)) {
	if (/^charts?(-|$)/.test(page) && existsSync(apiFile(page)) && !PAGES[page])
		throw new Error(`${page}: the page has an api.json, and it is not in the list`);
}

const apis = Object.entries(PAGES).map(([slug, parts]) => {
	const api = {
		component: slug,
		parts: parts.map((part) => {
			const declaration = findType(part.type);
			if (!declaration) throw new Error(`${slug}: no type ${part.type}`);
			const list = Node.isTypeAliasDeclaration(declaration)
				? members(declaration.getTypeNode())
				: declaration.getMembers();
			const defaultValues = defaults(part.file);
			const seen = new Set();
			const props = [];
			for (const member of list) {
				if (!Node.isPropertySignature(member) && !Node.isMethodSignature(member)) continue;
				const entry = prop(member, defaultValues);
				if (seen.has(entry.name)) continue;
				seen.add(entry.name);
				props.push(entry);
			}
			return {
				name: part.name,
				description: part.description,
				// `null` for a mark or a guide, which take only their own props.
				element: part.element ?? null,
				props,
				dataAttributes: part.dataAttributes.map(([name, description]) => ({ name, description }))
			};
		})
	};
	return [slug, api];
});
saveApis(apis);
