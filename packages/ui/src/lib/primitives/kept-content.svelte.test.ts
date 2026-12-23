import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import type { TableContext } from '../table/index.js';
import type { ControlName } from './form-reset-test.svelte';
import { CASES, read as readControl, settle } from '../test-utils/form-reset-cases.js';
import FormResetTest from './form-reset-test.svelte';
import KeptContentBoundTest from './kept-content-bound-test.svelte';
import KeptContentTest from './kept-content-test.svelte';
import KeptContentTreeTest from './kept-content-tree-test.svelte';
import KeptPropTest, { type StateName } from './kept-prop-test.svelte';

type Case = {
	/** A value and a different one. Each call gives new objects. */
	given: () => unknown;
	other: () => unknown;
	/** `extra`: more props, for the controlled mode. */
	mount: (value: unknown, extra?: object) => (value: unknown) => Promise<void>;
	change: () => unknown;
	read: () => unknown;
};

const press = (name: string, role: Parameters<typeof page.getByRole>[0] = 'button') =>
	userEvent.click(page.getByRole(role, { name, exact: true }));

let count = 0;
/** The props of a spread, with one that always changes. */
const more = (prop: string, value: unknown) => ({ [prop]: value, 'data-n': ++count });

const ATTRIBUTES = ['aria-expanded', 'aria-selected', 'aria-pressed', 'aria-checked'];
const readState = () =>
	Array.from(document.body.querySelectorAll('[role], button'), (element) =>
		ATTRIBUTES.map((name) => element.getAttribute(name))
	);

const state = (
	name: StateName,
	prop: string,
	given: () => unknown,
	other: () => unknown,
	change: () => unknown,
	props: object = {}
): Case => ({
	given,
	other,
	change,
	read: readState,
	mount(value, extra) {
		const all = (next: unknown) => ({ ...props, ...extra, ...more(prop, next) });
		const { rerender } = render(KeptPropTest, { state: name, more: all(value) });
		return (next) => rerender({ more: all(next) });
	}
});

const control = (name: ControlName, given: () => unknown, other: () => unknown): Case => ({
	given,
	other,
	change: CASES[name].change,
	read: readControl,
	mount(value, extra) {
		const props = { control: name, style: 'default' as const, first: undefined };
		const all = (next: unknown) => ({ ...extra, ...more('value', next) });
		const { rerender } = render(FormResetTest, { ...props, more: all(value) });
		return (next) => rerender({ more: all(next) });
	}
});

let context: TableContext;
const table = (
	name: 'Table' | 'DataGrid',
	prop: string,
	given: () => unknown,
	other: () => unknown,
	change: () => unknown
): Case => ({
	given,
	other,
	change,
	read: () => ({
		selected: page.getByRole('row', { selected: true }).elements().length,
		rows: readState(),
		sort: context.sortDescriptor && { ...context.sortDescriptor },
		hidden: ['name', 'role'].filter((id) => context.isColumnHidden(id)),
		widths: [...context.getColumnWidths()]
	}),
	mount(value) {
		const { rerender } = render(KeptContentTest, {
			table: name,
			more: more(prop, value),
			onContext: (next: TableContext) => (context = next)
		});
		return (next) => rerender({ more: more(prop, next) });
	}
});

const one = () => ['one'];
const none = () => [];
const apple = () => ['apple'];

const cases: Record<string, Case> = {
	Calendar: state(
		'Calendar',
		'value',
		() => ({ start: '2026-02-10', end: '2026-02-12' }),
		() => ({ start: '2026-02-10', end: '2026-02-20' }),
		async () => {
			await userEvent.click(page.getByText('16', { exact: true }));
			await userEvent.click(page.getByText('18', { exact: true }));
		},
		{ selectionMode: 'range' }
	),
	Accordion: state('Accordion', 'value', one, none, () => press('two')),
	ListBox: state('ListBox', 'value', one, none, () => press('two', 'option')),
	'ListBox with a Set': state(
		'ListBox',
		'value',
		() => new Set(['one']),
		() => new Set(),
		() => press('two', 'option')
	),
	Tree: state('Tree', 'selectedKeys', one, none, () => userEvent.click(page.getByText('two'))),
	'Tree with a Set': state(
		'Tree',
		'selectedKeys',
		() => new Set(['one']),
		() => new Set(),
		() => userEvent.click(page.getByText('two'))
	),
	'Tree, expandedKeys': {
		given: () => ['branch'],
		other: none,
		change: async () => {
			await userEvent.click(page.getByRole('treeitem').first());
			await userEvent.keyboard('{ArrowLeft}');
		},
		read: () => page.getByRole('treeitem').elements().length,
		mount(value, extra) {
			const all = (next: unknown) => ({ ...extra, ...more('expandedKeys', next) });
			const { rerender } = render(KeptContentTreeTest, { more: all(value) });
			return (next) => rerender({ more: all(next) });
		}
	},
	Select: control('SelectMultiple', apple, none),
	ComboBox: control('ComboBoxMultiple', apple, none),
	TransferList: control('TransferList', apple, none),
	Slider: control(
		'SliderRange',
		() => [30, 60],
		() => [10, 20]
	),
	DateRangePicker: control(
		'DateRangePicker',
		() => ({ start: '2026-02-10', end: '2026-02-12' }),
		() => ({ start: '2026-02-10', end: '2026-02-20' })
	)
};
for (const name of ['Table', 'DataGrid'] as const) {
	const add = (prop: string, ...rest: [() => unknown, () => unknown, () => unknown]) =>
		(cases[`${name}, ${prop}`] = table(name, prop, ...rest));
	add('selectedKeys', one, none, () => userEvent.click(page.getByText('two')));
	add(
		'sortDescriptor',
		() => ({ column: 'name', direction: 'ascending' }),
		() => ({ column: 'name', direction: 'descending' }),
		() => press('role')
	);
	add(
		'hiddenColumns',
		() => ['role'],
		none,
		() => context.setHiddenColumns(['name'])
	);
	add(
		'columnWidths',
		() => new Map([['name', 120]]),
		() => new Map([['name', 90]]),
		async () => {
			(page.getByTestId('resize-name').element() as HTMLElement).focus();
			await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}{Enter}');
		}
	);
}

describe('a new object with the content that the parent gave last', () => {
	describe.each(Object.entries(cases))('%s', (_, { given, other, mount, change, read }) => {
		it('keeps what the user did, each time', async () => {
			const give = mount(given());
			await settle();
			const before = read();
			await change();
			await settle();
			const changed = read();
			expect(changed).not.toEqual(before);
			for (let round = 0; round < 3; round++) {
				await give(given());
				await settle();
				expect(read()).toEqual(changed);
			}
		});

		it('follows the parent to a different content, and back', async () => {
			const give = mount(other());
			await settle();
			const first = read();
			await give(given());
			await settle();
			const second = read();
			expect(second).not.toEqual(first);
			await change();
			await settle();
			expect(read()).not.toEqual(second);
			await give(other());
			await settle();
			expect(read()).toEqual(first);
			await give(given());
			await settle();
			expect(read()).toEqual(second);
		});
	});

	// The parent has two ways to refuse a change. The first one is the controlled mode.
	it.each([
		['Accordion', 'controlledValue'],
		['ComboBox', 'controlledValue'],
		['DateRangePicker', 'controlledValue'],
		['ListBox', 'controlledValue'],
		['Select', 'controlledValue'],
		['Slider', 'controlledValue'],
		['TransferList', 'controlledValue'],
		['Tree', 'controlledSelectedKeys'],
		['Tree, expandedKeys', 'controlledExpandedKeys']
	])('%s refuses a change with `%s`', async (name, flag) => {
		const { given, other, mount, change, read: readAll } = cases[name];
		// The fields of the picker show the dates that the user chose, also when the parent
		// refuses them. The value is what the form sends.
		const read = name === 'DateRangePicker' ? () => readControl().sent : readAll;
		const give = mount(given(), { [flag]: true });
		await settle();
		const before = read();
		await change();
		await settle();
		expect(read()).toEqual(before);
		await give(given());
		await settle();
		expect(read()).toEqual(before);
		await give(other());
		await settle();
		expect(read()).not.toEqual(before);
	});

	// The second one is a binding: the parent then has the value of the user, thus the first
	// content is a change.
	const text = (name: string) => () => userEvent.click(page.getByText(name, { exact: true }));
	const resize = async () => {
		(page.getByTestId('resize-name').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}{ArrowRight}{ArrowRight}{Enter}');
	};
	it.each([
		['Accordion', 'value', () => press('two')],
		['ListBox', 'value', () => press('two', 'option')],
		['Calendar', 'value', cases.Calendar.change],
		['Table', 'selectedKeys', text('two')],
		['Table', 'sortDescriptor', () => press('role')],
		['Table', 'hiddenColumns', () => context.setHiddenColumns(['name'])],
		['Table', 'columnWidths', resize],
		['DataGrid', 'selectedKeys', text('two')],
		['DataGrid', 'sortDescriptor', () => press('role')],
		['DataGrid', 'hiddenColumns', () => context.setHiddenColumns(['name'])],
		['DataGrid', 'columnWidths', resize]
	] as const)(
		'%s takes the first %s back from a parent with a binding',
		async (part, prop, act) => {
			let refused = 0;
			render(KeptContentBoundTest, {
				part,
				prop,
				onContext: (next: TableContext) => (context = next),
				onRefuse: () => refused++
			});
			await settle();
			const table = part === 'Table' || part === 'DataGrid';
			const read = () => (table ? cases[`${part}, ${prop}`].read() : readState());
			const before = read();
			for (let round = 1; round <= 2; round++) {
				await act();
				await settle();
				expect(refused).toBeGreaterThanOrEqual(round);
				expect(read()).toEqual(before);
			}
		}
	);

	// The docs of the two groups say it: a parent refuses a change with a new array.
	it.each(['CheckboxGroup', 'ToggleGroup'] as const)(
		'is a new value for %s, but the same array is not',
		async (name) => {
			const { mount, change, read } =
				name === 'CheckboxGroup'
					? control(name, apple, none)
					: state(name, 'value', one, none, () => press('two'));
			const value = name === 'CheckboxGroup' ? apple() : one();
			const give = mount([]);
			await give(value);
			await settle();
			const before = read();
			await change();
			await settle();
			const changed = read();
			expect(changed).not.toEqual(before);
			await give(value);
			await settle();
			expect(read()).toEqual(changed);
			await give([...value]);
			await settle();
			expect(read()).toEqual(before);
		}
	);

	it('follows a list that the parent changed in place, then gave again as a copy', async () => {
		const { given, mount, change, read } = cases.ListBox;
		const value = given() as string[];
		const give = mount(value);
		await settle();
		const before = read();
		await change();
		await settle();
		value.push('three');
		await give([...value]);
		await settle();
		expect(read()).not.toEqual(before);
		const selected = page.getByRole('option', { selected: true }).elements();
		expect(selected.map((option) => option.textContent)).toContain('three');
	});
});
