import { dev } from '../../internal/environment.js';
import type { ChartContext, ChartPoint, ChartTable, ChartTexts } from '../root/context.js';
import type { ChartHierarchyProps } from '../types.js';
import { channelName } from './channel.js';
import { hierarchy, hierarchyMove, hierarchyPoints } from './hierarchy.js';
import { hasModifier } from './navigation.js';
import { numberFormatter, pointName } from './texts.js';

type TreeProps<T> = Omit<ChartHierarchyProps<T>, 'value'> &
	Partial<Pick<ChartHierarchyProps<T>, 'value'>>;

/**
 * The nodes, the texts and the keyboard of a mark of a hierarchy: a treemap, a sunburst, an icicle,
 * circles or a tree. Without a value channel, the nodes have only their names.
 */
export function createTree<T>(ctx: ChartContext, part: string, props: () => TreeProps<T>) {
	const built = $derived(
		hierarchy(
			props().data,
			{ ...props(), value: props().value ?? (() => 1) } as ChartHierarchyProps<T>,
			// Without values, the order of the rows is the only order.
			!!props().value
		)
	);
	const nodes = $derived(built.nodes);
	const points = $derived(hierarchyPoints(nodes));
	const total = $derived(
		nodes.reduce((sum, node) => (node.parent < 0 ? sum + node.weight : sum), 0)
	);

	$effect(() => {
		if (!dev) return;
		if (built.lost) {
			console.warn(
				`${part}: ${built.lost} rows are not in the chart, because their parents make a loop.`
			);
		}
		if (points.some((point, i) => point.key !== nodes[i].id)) {
			console.warn(`${part}: two rows have the same key. The children go to the first one.`);
		}
	});

	const format = $derived(numberFormatter(props().valueFormat, ctx.locale));
	const percent = $derived(
		new Intl.NumberFormat(ctx.locale, { style: 'percent', maximumFractionDigits: 1 })
	);
	const paths = $derived.by(() => {
		const out: string[] = [];
		nodes.forEach((node, i) => {
			out[i] = node.parent < 0 ? node.name : `${out[node.parent]} / ${node.name}`;
		});
		return out;
	});
	const share = (i: number) => (total ? percent.format(nodes[i].weight / total) : '');
	function texts(i: number): ChartTexts {
		if (!props().value) return { key: paths[i], values: [] };
		const values: ChartTexts['values'] = [[props().valueLabel ?? '', format(nodes[i].value)]];
		if (total) values.push(['', share(i)]);
		return { key: paths[i], values };
	}

	const names = $derived(points.map((point, i) => pointName(ctx, point as ChartPoint, texts(i))));
	const extras = $derived(
		nodes.map((node, i) => ({ category: points[i].x as string, depth: node.depth }))
	);

	return {
		get nodes() {
			return nodes;
		},
		get points() {
			return points as ChartPoint[];
		},
		/** The accessible name of each node. */
		get names() {
			return names;
		},
		/** The attributes of each node. */
		get extras() {
			return extras;
		},
		texts,
		/** The part of the registration that does not depend on the shape. */
		mark: {
			read: () => (points.length ? [{ name: '', points: points as ChartPoint[], breaks: [] }] : []),
			// The legend shows the categories of a mark with shares: here, the top level.
			share: () => '',
			table: (rowHeader?: string): ChartTable => ({
				head: [
					rowHeader ?? channelName(props().label ?? props().key, 'name'),
					...(props().value ? [props().valueLabel ?? channelName(props().value, 'value'), '%'] : [])
				],
				rows: points.map((point, i) => ({
					point: point as ChartPoint,
					header: paths[i],
					cells: props().value ? [[format(nodes[i].value)], [share(i)]] : []
				}))
			})
		},
		/** Moves in the hierarchy. The other keys go to the root. */
		keydown(event: KeyboardEvent, prefix: string) {
			const id = (event.target as Element).id;
			const from = +id.slice(prefix.length);
			if (!id.startsWith(prefix) || !nodes[from] || hasModifier(event)) return;
			const next = hierarchyMove(nodes, from, event.key);
			if (next === null) return;
			event.preventDefault();
			event.stopPropagation();
			if (next >= 0) document.getElementById(prefix + next)?.focus();
		}
	};
}
