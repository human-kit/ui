import { tick } from 'svelte';
import { page, userEvent } from 'vitest/browser';
import type { ControlName } from '../primitives/form-reset-test.svelte';

export const byId = (id: string) => page.getByTestId(id).element() as HTMLElement;
export const role = (name: Parameters<typeof page.getByRole>[0], options = {}) =>
	page.getByTestId('control').getByRole(name, options);
export const fill = (text: string) => async () => {
	const field = byId('control').querySelector('input:not([type=hidden]), textarea')!;
	await userEvent.fill(field, text);
};

/** Types in the segments of a date or of a time, from the first one. */
export const type = (group: string | null, keys: string) => async () => {
	const input = group ? role('group', { name: group }) : page.getByTestId('control');
	await userEvent.click(input.getByRole('spinbutton').first());
	await userEvent.keyboard(keys);
};

type Case = {
	/** The first value, what the form sends for it, and what a user does to change it. */
	first: unknown;
	sent: string[];
	change: () => Promise<unknown>;
};

export const CASES: Record<ControlName, Case> = {
	Input: { first: 'first', sent: ['first'], change: fill('other') },
	TextArea: { first: 'first', sent: ['first'], change: fill('other') },
	NumberField: { first: 12, sent: ['12'], change: fill('40') },
	SearchField: { first: 'first', sent: ['first'], change: fill('other') },
	Select: {
		first: 'apple',
		sent: ['apple'],
		async change() {
			await userEvent.click(role('combobox'));
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
		}
	},
	SelectMultiple: {
		first: ['apple'],
		sent: ['apple'],
		async change() {
			await userEvent.click(role('combobox'));
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
			await userEvent.keyboard('{Escape}');
		}
	},
	ComboBox: {
		first: 'apple',
		sent: ['Apple'],
		async change() {
			await userEvent.fill(role('combobox'), 'Pe');
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
		}
	},
	ComboBoxMultiple: {
		first: ['apple'],
		sent: [''],
		async change() {
			await userEvent.fill(role('combobox'), 'Pe');
			await userEvent.click(page.getByRole('option', { name: 'Pear' }));
			await userEvent.keyboard('{Escape}');
		}
	},
	Autocomplete: {
		first: { text: '', keys: ['apple'] },
		sent: [''],
		async change() {
			await fill('Pe')();
			await userEvent.click(role('option', { name: 'Pear' }));
		}
	},
	Command: { first: 'first', sent: ['first'], change: fill('other') },
	Checkbox: { first: true, sent: ['on'], change: () => userEvent.click(role('checkbox')) },
	Switch: { first: true, sent: ['on'], change: () => userEvent.click(role('switch')) },
	CheckboxGroup: {
		first: ['apple'],
		sent: ['apple'],
		async change() {
			await userEvent.click(role('checkbox', { name: 'Apple' }));
			await userEvent.click(role('checkbox', { name: 'Pear' }));
		}
	},
	RadioGroup: {
		first: 'apple',
		sent: ['apple'],
		change: () => userEvent.click(role('radio', { name: 'Pear' }))
	},
	Slider: {
		first: 30,
		sent: ['30'],
		async change() {
			await userEvent.click(page.getByTestId('control'), { position: { x: 160, y: 10 } });
		}
	},
	SliderRange: {
		first: [30, 60],
		sent: ['30', '60'],
		async change() {
			await userEvent.click(page.getByTestId('control'), { position: { x: 180, y: 10 } });
		}
	},
	PinInput: {
		first: '12',
		sent: ['12'],
		async change() {
			await userEvent.click(byId('control').querySelectorAll('input')[2]);
			await userEvent.keyboard('34');
		}
	},
	Rating: { first: 1, sent: ['1'], change: () => userEvent.click(role('radio').nth(2)) },
	ColorPicker: {
		first: '#ff0000',
		sent: ['#ff0000'],
		async change() {
			await fill('#00ff00')();
			await userEvent.keyboard('{Enter}');
		}
	},
	DatePicker: { first: '2026-02-10', sent: ['2026-02-10'], change: type(null, '03152027') },
	DateRangePicker: {
		first: { start: '2026-02-10', end: '2026-02-12' },
		sent: ['2026-02-10', '2026-02-12'],
		change: type('end', '03152027')
	},
	TimePicker: { first: '09:30', sent: ['09:30'], change: type(null, '1145PM') },
	TransferList: {
		first: ['apple'],
		sent: ['apple'],
		change: () => userEvent.click(role('button', { name: 'Move all' }))
	},
	Mention: { first: 'Hi @[Ana](1)', sent: ['Hi @[Ana](1)'], change: fill('other') },
	TagsInput: {
		first: ['apple'],
		sent: ['apple'],
		async change() {
			await fill('pear')();
			await userEvent.keyboard('{Enter}');
		}
	}
};

/** The empty value, for the controls that do not answer an undefined one with it at the start. */
export const EMPTY: Partial<Record<ControlName, unknown>> = {
	ComboBoxMultiple: [],
	Autocomplete: { text: '', keys: [] },
	Command: '',
	CheckboxGroup: [],
	TransferList: [],
	Mention: '',
	TagsInput: []
};

const ATTRIBUTES = [
	'aria-checked',
	'aria-selected',
	'aria-valuenow',
	'aria-valuetext',
	'aria-invalid',
	'data-state',
	'data-placeholder',
	'data-empty'
];

/** What the user sees, what a screen reader hears, what the form sends, and the bound variable. */
export function read() {
	const control = byId('control');
	return {
		text: control.innerText,
		native: [...control.querySelectorAll<HTMLInputElement>('input, textarea, select')].map(
			(field) => [field.value, field.checked]
		),
		aria: [...control.querySelectorAll('*')].map((element) =>
			ATTRIBUTES.map((name) => element.getAttribute(name))
		),
		sent: [...new FormData(byId('form') as HTMLFormElement).values()],
		bound: byId('bound').textContent
	};
}

/** The reset ends in a task after the event. */
export async function settle() {
	await new Promise((resolve) => setTimeout(resolve, 30));
	await tick();
}
