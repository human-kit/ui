/* eslint-disable @typescript-eslint/no-explicit-any -- the input of a model has no type. */
/** The tool that lets an agent change cells. It is here, so that a grid without edits does not load it. */
import type { ToolKit } from '../agent.js';
import type { Key } from '../core.js';

export type AgentChange = { key: Key; column: string; value: unknown };
/** A change that passed the checks of the tool, with the value in the type of the field. */
export type TypedChange = { index: number; field: string; value: unknown };

type Target = {
	/** The position of the row and the field, or the reason why the agent cannot change the cell. */
	cell(key: Key, column: string): { index: number; field: string; config: any } | string;
	/** A value of the column that is not empty, to know its type. */
	sample(field: string): unknown;
	value(index: number, field: string): unknown;
	row(index: number): unknown;
	write(changes: TypedChange[]): Promise<{
		edits: unknown[];
		skipped: { index: number; field: string; message?: string; reason: string }[];
		saved: Promise<boolean>;
		staged: boolean;
	}>;
};

/** Changes the value of a model to the type of the field. The text is the reason why it cannot. */
function typed(
	given: unknown,
	config: any,
	sample: unknown,
	current: unknown,
	row: unknown
): { value: unknown } | string {
	const options = config.options as any[] | undefined;
	if (given === null || given === '') {
		const empty = current === null || current === undefined ? current : config.empty;
		if (empty === null || (empty === undefined && 'empty' in config)) return { value: empty };
		if (given === '' && typeof sample === 'string' && !options) return { value: '' };
		return 'This column does not accept an empty value';
	}
	if (options) {
		for (const option of options) {
			const full = typeof option === 'object' && option !== null && 'value' in option;
			const value = full ? option.value : option;
			const label = full ? option.label : String(option);
			if (Object.is(value, given) || String(value) === given || label === given) return { value };
		}
		return 'The value is not one of the options';
	}
	if (config.type === 'custom' && !config.parse) return 'A tool cannot change this column';
	if (config.parse) {
		if (typeof given !== 'string') return 'The value must be a text';
		try {
			return { value: config.parse(given, row) };
		} catch (e) {
			return e instanceof Error ? e.message : String(e);
		}
	}
	const type = config.type ?? (sample instanceof Date ? 'date' : typeof sample);
	if (type === 'number')
		return typeof given === 'number' && Number.isFinite(given)
			? { value: given }
			: 'The value must be a number';
	if (type === 'bigint')
		return (typeof given === 'string' && /^-?\d+$/.test(given)) || Number.isSafeInteger(given)
			? { value: BigInt(given as string) }
			: 'The value must be a whole number';
	if (type === 'boolean')
		return typeof given === 'boolean' ? { value: given } : 'The value must be true or false';
	if (type === 'date') {
		if (typeof given !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(given))
			return 'The value must be an ISO date';
		if (!(sample instanceof Date)) return { value: given };
		// A day without a time is a day of the user, not of UTC.
		const date = new Date(given.length === 10 ? `${given}T00:00:00` : given);
		return Number.isNaN(date.getTime()) ? 'The value must be an ISO date' : { value: date };
	}
	return typeof given === 'string' ? { value: given } : 'The value must be a text';
}

export function editTool(kit: ToolKit, grid: Target) {
	const access = kit.options.edit;
	if (!access) return;
	kit.add(
		'edit',
		`${access.description} The user must confirm.`,
		{
			type: 'object',
			additionalProperties: false,
			required: ['changes'],
			properties: {
				changes: {
					type: 'array',
					minItems: 1,
					items: {
						type: 'object',
						additionalProperties: false,
						required: ['key', 'column', 'value'],
						properties: {
							key: { type: ['string', 'number'] },
							column: { type: 'string' },
							value: {}
						}
					}
				}
			}
		},
		false,
		async (input) => {
			const given = input.changes as AgentChange[];
			if (!Array.isArray(given) || !given.length) kit.fail('changes must be a list');
			if (given.length > (kit.options.maxRows ?? 200)) kit.fail('Too many changes in one call');
			// Each change is checked before the user sees the question.
			const changes = given.map((change) => {
				const column = kit.column(change?.column).id;
				const cell = grid.cell(change.key, column);
				if (typeof cell === 'string') return kit.fail(`${column}, ${String(change.key)}: ${cell}`);
				const result = typed(
					change.value,
					cell.config,
					grid.sample(cell.field),
					grid.value(cell.index, cell.field),
					grid.row(cell.index)
				);
				if (typeof result === 'string')
					return kit.fail(`${column}, ${String(change.key)}: ${result}`);
				return { index: cell.index, field: cell.field, value: result.value };
			});
			const asked = given.map(({ key, column, value }) => ({ key, column, value }));
			if ((await access.confirm(asked)) !== true) kit.fail('The user did not confirm');
			const done = await grid.write(changes);
			const saved = await done.saved;
			return {
				changed: changes.length - done.skipped.length,
				skipped: done.skipped.map((s) => ({ field: s.field, reason: s.message ?? s.reason })),
				saved,
				// In the batch mode the changes wait for the user.
				waiting: done.staged
			};
		},
		{ destructiveHint: true, consequentialHint: true }
	);
}
