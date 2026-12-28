/** Takes away a column that goes, from the sort, the filter, the groups and the hidden columns. */
import type { GridApi } from '../core.js';

export function forgetColumn(grid: GridApi<never>, id: string) {
	const column = id as never;
	if (grid.sorting?.descriptors.some((d) => d.column === id)) grid.sorting.remove(column);
	else if (grid.sort?.column === id) grid.setSort(undefined);
	grid.filtering?.clear(column);
	const groups = grid.expansion?.groupBy as string[] | undefined;
	if (groups?.includes(id))
		grid.expansion!.setGroupBy(groups.filter((g) => g !== id) as never as never[]);
	if (grid.hiddenColumns.includes(id as never))
		grid.setHiddenColumns([...grid.hiddenColumns].filter((c) => c !== id));
}
