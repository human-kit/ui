---
title: Grid analysis
description: Row groups with totals, pivot tables, charts from cells, a side bar and a status bar for the Svelte Grid, with types inferred from your data.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Groups from './demos/groups.svelte';
	import groupsSource from './demos/groups.svelte?highlight';
	import Pivot from './demos/pivot.svelte';
	import pivotSource from './demos/pivot.svelte?highlight';
	import Chart from './demos/chart.svelte';
	import chartSource from './demos/chart.svelte?highlight';
	import Panels from './demos/panels.svelte';
	import panelsSource from './demos/panels.svelte?highlight';
	import Calculations from './demos/calculations.svelte';
	import calculationsSource from './demos/calculations.svelte?highlight';
	import api from './api.json';
</script>

# Grid analysis

This page tells you how to group, total, pivot and chart the rows of a [DataGrid](/docs/datagrid).

## Row groups and totals

Give `grouping` and name the columns in `groupBy`, the first level first. `GroupPanel` shows the levels. The user drags a column title to it, or uses the **Add group** menu.

<Demo source={groupsSource}><Groups /></Demo>

- `aggregate` gives a column a total in each group row: `sum`, `avg`, `min`, `max`, `count`, `first`, `last` or your function. The type of the field limits the names.
- `groupTotals` and `grandTotal` add total rows at the top or at the bottom. `pinGrandTotal` keeps the grand total in view.
- `stickyGroups` keeps the rows of the open groups at the top during a scroll.
- `groupValues={{ status: ['New', 'Active', 'Done'] }}` always shows these groups of the first level, also with no rows. Without `groupSort`, they keep the order of the list.
- `groupDisplay="inline"` puts the names of the groups in the column of your rows, with no more columns. The totals are in their own columns. With `groupTotals="bottom"`, the snippet `aggregate_<id>` of that column is the last row of each group, for example a field that adds a row.
- `expanded` takes `true`, `false` or a number of levels. `bind:expanded` needs a variable from `expansionFor`.
- With `selectionMode="multiple"`, the checkbox of a group selects its rows.
- On a group row, `Enter` opens or closes it and `*` opens all the rows of the level.

## Calculations of the user

The user can change the values of a grid without a pivot. In this demo, **Add a column** in the toolbar makes a column from an expression. The menu of a column has **Show values as**. A double click on the budget of a group changes all its rows.

<Demo source={calculationsSource}><Calculations /></Demo>

- `calculating` makes columns from expressions such as `[budget] / [units]`. An id that does not exist in a literal expression does not compile. They sort, filter, give totals and go into exports.
- `showingValues` shows a column as a part of a total, a difference, a running total or a rank.
- `groupEditing` with `groupEdit: 'proportional'` or `'equal'` spreads a new total to the rows, as one step of undo. With `'rename'`, `F2` on a group renames it in all its rows.

## Pivot

Give `pivoting`. The pivot model puts the values of one field in rows, and of another one in columns. `PivotPanel` lets the user change it, with a drag or with the keyboard. In this demo, open the **Pivot** tab: the panel is in the side bar.

<Demo source={pivotSource}><Pivot /></Demo>

- The model is plain data that you can save. Get its first value from `pivotFor`. A field that does not exist, or an aggregate that does not fit a field, does not compile.
- A field of dates can be a level by `year`, `quarter`, `month`, `week` or `day`.
- `showAs` shows a value as a part of a total, a difference, a running total or a rank.
- A double click or `Enter` on a value shows its source rows.
- For a pivot that the server calculates, use `serverRows` with `pivot`.

## Charts

Give `charting`. The grid makes a chart from its rows, from the selected cells, from its groups or from its pivot, with [Chart](/docs/chart) of this library. The chart follows the items, the sort, the filters and the selection.

<Demo source={chartSource}><Chart /></Demo>

- `GridChart` shows the chart where you put it, with a choice of type, its settings, a data table and the download.
- The model has `type`, `source`, `category`, `series` and more. The grid chooses what the model does not give.
- With `ranges` and `menus`, the menu of the cells has **Chart**.
- With `crossFilter` and `filtering`, a click on a bar or a slice filters the grid.

## Side bar and status bar

`GridSideBar` has the panels of the grid at one side of it: columns, filters, groups, pivot, chart and your own panels. It shows only the panels of the modules that are on. `GridStatusBar` shows the number of rows, and for the selected cells the count, the sum and the average.

<Demo source={panelsSource}><Panels /></Demo>

Put the grid inside the side bar. When a panel opens, only the width of the grid changes. In a narrow place, the panel covers the grid. On a phone, it is a sheet at the bottom of the screen. A tab opens and closes its panel, and `Escape` closes it.

## API reference

<ApiReference api={api} />
