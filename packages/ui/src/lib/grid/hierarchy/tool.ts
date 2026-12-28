/** The tools of an agent for groups and trees. */
import type { ToolKit } from '../agent.js';
import type { GridExpansionApi } from '../core.js';

export function tools<T>(expansion: GridExpansionApi<T>, kit: ToolKit): void {
	const max = kit.options.maxRows ?? 200;
	const aggregated = () => expansion.groupable.map((c) => c.id).filter(kit.field);
	/** The levels before the first one of a column that the agent cannot see. */
	const levels = () => {
		const all = expansion.groupBy;
		const hidden = all.findIndex((id) => !kit.field(id));
		return hidden < 0 ? all : all.slice(0, hidden);
	};
	/** The names of the groups after a hidden level tell its values. */
	const listed = () => {
		const all = expansion.list();
		const open = levels();
		const shown =
			open.length === expansion.groupBy.length
				? all
				: all.filter((g) => g.field !== undefined && open.includes(g.field));
		return kit.secret() ? byName(shown) : shown;
	};
	/** The groups can be in the order of the totals of a hidden column: here each level is in the order of its names. */
	function byName<G extends { level: number; label: string }>(list: G[]): G[] {
		const path: string[] = [];
		return list
			.map((group) => {
				path.length = group.level;
				path[group.level] = group.label;
				return { group, path: [...path] };
			})
			.sort((a, b) => {
				const n = Math.min(a.path.length, b.path.length);
				for (let i = 0; i < n; i++) {
					const d = (a.path[i] ?? '').localeCompare(b.path[i] ?? '', undefined, { numeric: true });
					if (d) return d;
				}
				return a.path.length - b.path.length;
			})
			.map((entry) => entry.group);
	}
	kit.add(
		'groups',
		'Lists the groups of the grid, with the number of rows and the totals of each one. ' +
			'"columns" names the columns whose totals you want.',
		{
			type: 'object',
			properties: {
				columns: { type: 'array', items: { type: 'string' } },
				limit: { type: 'integer', minimum: 1, maximum: max },
				offset: { type: 'integer', minimum: 0 }
			},
			required: [],
			additionalProperties: false
		},
		true,
		(input) => {
			const columns = ((input.columns ?? []) as unknown[]).map((id) => kit.column(id).id);
			const all = listed();
			const from = Math.max(0, (input.offset as number) | 0);
			const limit = Math.min(max, (input.limit as number) ?? 50);
			const values = (key: (typeof all)[number]['key'] | null) =>
				Object.fromEntries(columns.map((c) => [c, expansion.aggregate(key, c) ?? null]));
			return {
				groupBy: levels(),
				groupable: aggregated(),
				total: values(null),
				groupCount: all.length,
				...(from + limit < all.length && { nextOffset: from + limit }),
				groups: all.slice(from, from + limit).map((g) => ({
					key: g.key,
					name: g.label,
					column: g.field ?? null,
					level: g.level,
					count: g.count,
					open: g.expanded,
					totals: values(g.key)
				}))
			};
		}
	);
	if (kit.options.access === 'read') return;
	kit.add(
		'expand',
		'Opens or closes a group that the user sees. Give the key from the tool "groups", or all.',
		{
			type: 'object',
			properties: {
				key: { type: ['string', 'number'] },
				all: { type: 'boolean' },
				open: { type: 'boolean', description: 'The default is true.' }
			},
			required: [],
			additionalProperties: false
		},
		false,
		(input) => {
			const open = input.open !== false;
			if (input.all) {
				if (open) expansion.expandAll();
				else expansion.collapseAll();
			} else if (input.key === undefined) kit.fail('Give a key, or all');
			else if (!listed().some((g) => g.key === input.key))
				kit.fail(`No group with key ${input.key}`);
			else if (!(open ? expansion.expand(input.key) : expansion.collapse(input.key)))
				kit.fail(`No group with key ${input.key}`);
			return {};
		}
	);
}
