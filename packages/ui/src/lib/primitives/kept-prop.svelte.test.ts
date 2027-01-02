import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import KeptPropObjectsTest from './kept-prop-objects-test.svelte';
import KeptPropParentTest from './kept-prop-parent-test.svelte';
import { tabTo } from '../test-utils/preview-card.js';
import KeptPropTest, { STATES, type StateName } from './kept-prop-test.svelte';

const press = (name: string, role: Parameters<typeof page.getByRole>[0] = 'button') =>
	userEvent.click(page.getByRole(role, { name, exact: true }));

type Case = {
	/** The prop, a value for it, and what a user does to change it. */
	prop: string;
	given: unknown;
	/** A different value, when the prop does not take `null`. */
	other?: unknown;
	change: () => Promise<unknown>;
};

const CASES: Record<StateName, Case> = {
	Accordion: { prop: 'value', given: ['one'], other: [], change: () => press('two') },
	AlertDialog: { prop: 'open', given: false, change: () => press('one') },
	Breadcrumbs: {
		prop: 'expanded',
		given: false,
		change: () => userEvent.click(page.getByRole('button'))
	},
	Calendar: {
		prop: 'value',
		given: '2026-02-10',
		change: () => userEvent.click(page.getByText('17', { exact: true }))
	},
	CalendarView: {
		prop: 'view',
		given: 'days',
		other: 'months',
		change: () => userEvent.click(page.getByText('one'))
	},
	Carousel: { prop: 'index', given: 0, other: 2, change: () => press('Next slide') },
	CarouselAutoplay: {
		prop: 'playing',
		given: false,
		other: true,
		// The name of the button is its state.
		change: () => userEvent.click(page.getByRole('button', { name: /automatic slides/ }))
	},
	Clock: {
		prop: 'value',
		given: '09:30',
		async change() {
			(page.getByRole('spinbutton').first().element() as HTMLElement).focus();
			await userEvent.keyboard('{ArrowDown}');
		}
	},
	Collapsible: { prop: 'open', given: false, change: () => press('one') },
	CommandOpen: { prop: 'open', given: false, change: () => press('one') },
	CommandQuery: {
		prop: 'query',
		given: 'o',
		other: '',
		change: () => userEvent.fill(page.getByRole('combobox'), 'five')
	},
	Composer: {
		prop: 'value',
		given: 'first',
		async change() {
			await userEvent.click(page.getByRole('textbox'));
			await userEvent.keyboard('other');
		}
	},
	Dialog: { prop: 'open', given: false, change: () => press('one') },
	Drawer: { prop: 'open', given: false, change: () => press('one') },
	ListBox: { prop: 'value', given: ['one'], change: () => press('two', 'option') },
	Menu: { prop: 'open', given: false, change: () => press('one') },
	MenuCheckbox: { prop: 'checked', given: false, change: () => press('one', 'menuitemcheckbox') },
	MenuRadio: { prop: 'value', given: 'one', change: () => press('two', 'menuitemradio') },
	NavigationMenu: { prop: 'value', given: null, other: 'one', change: () => press('one') },
	Popover: { prop: 'open', given: false, change: () => press('one') },
	PreviewCard: {
		prop: 'open',
		given: false,
		async change() {
			await tabTo(page.getByRole('link').element() as HTMLElement);
			await expect.element(page.getByRole('group')).toBeVisible();
		}
	},
	Separator: {
		prop: 'value',
		given: 50,
		other: 10,
		async change() {
			(page.getByRole('separator').element() as HTMLElement).focus();
			await userEvent.keyboard('{ArrowRight}');
		}
	},
	Stepper: { prop: 'value', given: 'one', other: 'three', change: () => press('two') },
	StepperCompleted: { prop: 'completed', given: [], other: ['four'], change: () => press('Next') },
	Tabs: { prop: 'value', given: 'one', change: () => press('two', 'tab') },
	TagsInput: {
		prop: 'value',
		given: ['one'],
		other: ['one', 'two'],
		change: () => userEvent.type(page.getByRole('textbox'), 'three{Enter}')
	},
	Toggle: { prop: 'selected', given: false, change: () => press('one') },
	ToggleGroup: { prop: 'value', given: ['one'], change: () => press('two') },
	Tree: {
		prop: 'selectedKeys',
		given: ['one'],
		change: () => userEvent.click(page.getByText('two'))
	}
};

const ATTRIBUTES = ['label', 'expanded', 'selected', 'checked', 'pressed', 'valuenow', 'valuetext'];

/** What a screen reader gets, the text of a field, and the layers that are open. */
const read = () => ({
	aria: Array.from(document.body.querySelectorAll('[role], button'), (element) => [
		element.getAttribute('role'),
		...ATTRIBUTES.map((name) => element.getAttribute(`aria-${name}`))
	]),
	text: document.querySelector('[role=textbox], textarea')?.textContent
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

describe('the objects of `keptProp`', () => {
	const value = () => page.getByRole('button').element().textContent;

	// A detail of the compiler, not of its documentation. When a new version of Svelte fails here,
	// `keptProp` needs another way to the props object: without it, a spread forgets the state.
	it('are the props object and the rest proxy', async () => {
		const objects: object[] = [];
		await render(KeptPropObjectsTest, { value: 'a', onObjects: (...all) => objects.push(...all) });
		expect(objects[0]).not.toBe(objects[1]);
		expect('value' in objects[0]).toBe(true);
		expect('value' in objects[1]).toBe(false);
	});

	it.each(['a', undefined])('follow the parent with two rest proxies, from %s', async (first) => {
		const { rerender } = await render(KeptPropObjectsTest, { value: first, onlyRest: true });
		await press('Write');
		await expect.poll(value).toBe('written');
		for (const next of ['b', 'c', 'b']) {
			await rerender({ value: next });
			await expect.poll(value).toBe(next);
			await press('Write');
			await expect.poll(value).toBe('written');
		}
	});

	// Svelte compares a write with the last value that it read, and nothing reads the prop itself.
	it.each([false, true])('keep a write of the earlier value, onlyRest %s', async (onlyRest) => {
		const { rerender } = await render(KeptPropObjectsTest, { value: 'written', onlyRest });
		await rerender({ value: 'b' });
		await expect.poll(value).toBe('b');
		await press('Write');
		await expect.poll(value).toBe('written');
	});

	// Svelte makes a deep proxy of an object that a component writes in a prop with no binding. A
	// list of a thousand files was then slow to read, and its items were not the ones of the page.
	it('give back the list that the component wrote, and not a proxy of it', async () => {
		const written = [{ id: 1 }];
		const { component } = await render(KeptPropObjectsTest, { value: [], written });
		await press('Write');
		await settle();
		expect(component.read()).toBe(written);
		expect((component.read() as typeof written)[0]).toBe(written[0]);
	});

	it('write the binding of the parent with two rest proxies', async () => {
		let bound = $state('a');
		await render(KeptPropObjectsTest, {
			onlyRest: true,
			get value() {
				return bound;
			},
			set value(next) {
				bound = next;
			}
		});
		await press('Write');
		await expect.poll(value).toBe('written');
		expect(bound).toBe('written');
		bound = 'b';
		await expect.poll(value).toBe('b');
	});
});

it('follows a parent that writes its own state in the callback, each time', async () => {
	await render(KeptPropParentTest);
	const trigger = page.getByRole('button', { name: 'Details' }).element();
	for (let round = 0; round < 3; round++) {
		await press('Details');
		await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('true');
		await press('Close');
		await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('false');
	}
});

it('keeps the typed text when the parent replaces the object that the value comes from', async () => {
	await render(KeptPropParentTest);
	const field = page.getByRole('textbox', { name: 'Name' });
	await userEvent.fill(field, 'Ana Gomez');
	await press('Change the role');
	await settle();
	await expect.element(field).toHaveValue('Ana Gomez');
	await press('Change the name');
	await expect.element(field).toHaveValue('Eva');
});

describe('a state of a component with a spread that changes', () => {
	describe.each(STATES)('%s', (state) => {
		const { prop, given, other = null, change } = CASES[state];

		it.each([
			['no value', {}],
			['a value that does not change', { [prop]: given }]
		])('keeps what the user did, from %s', async (_, first) => {
			// The splitter needs a value.
			const base = state === 'Separator' ? { value: given } : first;
			const { rerender } = await render(KeptPropTest, { state, more: { ...base, 'data-n': 1 } });
			await settle();
			const before = read();
			await change();
			await settle();
			const changed = read();
			expect(changed).not.toEqual(before);
			await rerender({ more: { ...base, 'data-n': 2 } });
			await settle();
			expect(read()).toEqual(changed);
		});

		it('follows the parent when it passes a different value', async () => {
			const { rerender } = await render(KeptPropTest, {
				state,
				more: { 'data-n': 1, [prop]: other }
			});
			await rerender({ more: { [prop]: given } });
			await settle();
			const at = read();
			await change();
			await settle();
			expect(read()).not.toEqual(at);
			// To a different value and back: the value of the user is gone.
			await rerender({ more: { [prop]: other } });
			await settle();
			await rerender({ more: { [prop]: given } });
			await settle();
			expect(read()).toEqual(at);
		});
	});
});
