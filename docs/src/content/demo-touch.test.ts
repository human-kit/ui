import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, page, server, userEvent } from 'vitest/browser';
import type { Component } from 'svelte';
import '../app.css';
// Each demo imports the library, and in a new run the server compiles all of it first: 20 s on a
// busy machine. Here that time is part of the load of this file. Without this line it is part of the
// first case that renders a demo, whichever it is, and that case can pass its time limit.
import '@human-kit/ui';

/*
 * A page shows the code of one demo, and a reader copies it. Thus each demo writes its own classes,
 * and copies of the same part drift apart: thumb-sized rows in `Menu` and 27 px rows in `Select`.
 * This test renders the demos of a family on a phone and compares what a finger and a key get:
 * the options of a list, the trigger of a `Select` and the days of a calendar.
 *
 * Only Chromium can emulate a touch screen here.
 */

const chromium = server.browser === 'chromium';

const demos = import.meta.glob<{ default: Component }>('./*/demos/*.svelte');
const sources = import.meta.glob<string>('./*/demos/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
});

/** How a person gets to the options of a demo. */
type Opens =
	| 'inline'
	| 'select'
	| 'combobox'
	| 'mention'
	| 'menu'
	| 'submenu'
	| 'context'
	| 'menubar'
	| 'composer'
	| 'command';

/** The demos with a list of options or of menu items. */
const lists: Record<string, Opens> = {
	'select/hero': 'select',
	'select/multiple': 'select',
	'combobox/hero': 'combobox',
	'combobox/modes': 'combobox',
	'combobox/tags': 'combobox',
	'tags-input/suggestions': 'combobox',
	'autocomplete/hero': 'inline',
	'autocomplete/multiple': 'inline',
	'mention/input': 'mention',
	'mention/textarea': 'mention',
	'mention/async': 'mention',
	'listbox/hero': 'inline',
	'listbox/multiple': 'inline',
	'scroll-area/list': 'inline',
	'transfer-list/hero': 'inline',
	'transfer-list/filter': 'inline',
	'transfer-list/reorder': 'inline',
	'transfer-list/virtualized': 'inline',
	'transfer-list/disabled': 'inline',
	'menu/hero': 'menu',
	'menu/groups': 'menu',
	'menu/checkable': 'menu',
	'menu/submenu': 'submenu',
	'menu/searchable-submenu': 'submenu',
	'menu/context': 'context',
	'menu/action-sheet': 'menu',
	'menubar/hero': 'menubar',
	'menubar/vertical': 'menubar',
	'composer/mentions': 'composer',
	'command/async': 'inline',
	'command/hero': 'command',
	'sortable/move-to': 'menu',
	'kanban/board': 'menu',
	'toolbar/hero': 'select',
	'pagination/table': 'select',
	'field/controls': 'select',
	'calendar/locale': 'select'
};

type Side = 'below' | 'above';

/**
 * The popups at their first open on a phone of 390x800, and on the 500px that its keyboard
 * leaves. Each entry has the distance of the field from the top of the screen at that time, as
 * the docs page shows the demo or as a person scrolls to it, and the side on which the popup
 * opened when the rows were 27px. `keyboard` is only for a field that takes text.
 *
 * `combobox/modes` and `combobox/tags` have no `keyboard` entry: their rows of 40px do not fit
 * under a field in the middle of those 500px, so their popups open above there.
 */
const firstOpen: Record<string, { screen: [number, Side]; keyboard?: [number, Side] }> = {
	'select/hero': { screen: [406, 'below'] },
	'select/multiple': { screen: [398, 'below'] },
	'calendar/locale': { screen: [398, 'below'] },
	'field/controls': { screen: [398, 'below'] },
	'pagination/table': { screen: [398, 'below'] },
	'toolbar/hero': { screen: [339, 'below'] },
	'combobox/hero': { screen: [421, 'below'], keyboard: [421, 'above'] },
	'combobox/modes': { screen: [398, 'below'] },
	'combobox/tags': { screen: [403, 'below'] },
	'tags-input/suggestions': { screen: [403, 'below'], keyboard: [253, 'above'] },
	'mention/input': { screen: [381, 'below'], keyboard: [381, 'above'] },
	'mention/textarea': { screen: [359, 'below'], keyboard: [209, 'below'] },
	'mention/async': { screen: [377, 'below'], keyboard: [227, 'below'] },
	'composer/mentions': { screen: [398, 'below'], keyboard: [248, 'below'] },
	'menu/hero': { screen: [379, 'below'] },
	'menu/groups': { screen: [398, 'below'] },
	'menu/checkable': { screen: [398, 'below'] },
	'menu/submenu': { screen: [398, 'below'] },
	'menu/searchable-submenu': { screen: [398, 'below'], keyboard: [248, 'above'] },
	'menubar/hero': { screen: [377, 'below'] },
	'menubar/vertical': { screen: [398, 'below'] },
	'sortable/move-to': { screen: [398, 'below'] },
	'kanban/board': { screen: [381, 'below'] }
};

/** What opens a popup, and what it hangs from. */
const anchors: Partial<Record<Opens, string>> = {
	select: '[data-select-trigger]',
	combobox: 'input',
	mention: 'textarea, input',
	menu: '[aria-haspopup="menu"]',
	submenu: '[aria-haspopup="menu"]',
	menubar: '[role="menubar"] [role="menuitem"]',
	composer: '[aria-label="Mention a person"]'
};

/** The demos with a `Select.Trigger`. The one of the toolbar is a control of the toolbar. */
const selects = [
	'select/hero',
	'select/multiple',
	'calendar/locale',
	'field/controls',
	'pagination/table',
	'toolbar/hero'
];

/** The demos with days to press. */
const calendars: Record<string, 'inline' | 'picker'> = {
	// The reference of the look: the other demos give the same one.
	'calendar/birth-date': 'inline',
	'calendar/hero': 'inline',
	'calendar/range': 'inline',
	'calendar/locale': 'inline',
	'datepicker/hero': 'picker',
	'datepicker/birth-date': 'picker',
	'datepicker/bounds': 'picker',
	'daterangepicker/hero': 'picker',
	'daterangepicker/bounds': 'picker',
	'field/controls': 'picker'
};

const name = (path: string) => path.slice('./'.length, -'.svelte'.length).replace('/demos/', '/');
const load = async (demo: string) => {
	const [page, file] = demo.split('/');
	return (await demos[`./${page}/demos/${file}.svelte`]()).default;
};

/* The touch screen. The types of the docs app do not have `send`. */
const send = (method: string, params: object) =>
	(cdp() as unknown as { send: (method: string, params: object) => Promise<void> }).send(
		method,
		params
	);

/**
 * `app.css` gives each input 16px on a touch screen, whatever its classes say. A reader of a demo
 * does not have that rule, thus it goes away here: the text size is the one of the demo.
 */
function removeInputFloor(parent: CSSStyleSheet | CSSGroupingRule): number {
	let removed = 0;
	for (let index = parent.cssRules.length - 1; index >= 0; index--) {
		const rule = parent.cssRules[index];
		if (rule instanceof CSSStyleRule && rule.selectorText.startsWith('input, select, textarea')) {
			parent.deleteRule(index);
			removed++;
		} else if (rule instanceof CSSGroupingRule) {
			removed += removeInputFloor(rule);
		}
	}
	return removed;
}

const still = document.createElement('style');
still.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';

beforeAll(async () => {
	if (!chromium) return;
	await page.viewport(390, 800);
	await send('Emulation.setTouchEmulationEnabled', { enabled: true });
	let removed = 0;
	for (const sheet of document.styleSheets) removed += removeInputFloor(sheet);
	expect(removed).toBeGreaterThan(0);
	document.head.append(still);
});
afterAll(async () => {
	if (!chromium) return;
	await send('Emulation.setTouchEmulationEnabled', { enabled: false });
	document.documentElement.classList.remove('dark');
	still.remove();
});

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const all = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
	...root.querySelectorAll<T>(selector)
];
const shown = (element: Element) =>
	element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
const first = async (selector: string) => {
	await expect.poll(() => all(selector).find(shown), { timeout: 5000 }).toBeDefined();
	return all(selector).find(shown)!;
};

const ROWS = '[role="option"], [role^="menuitem"]';
const rows = () => all(ROWS).filter(shown);
/** A row that no state marks: a press on it must be the thing that changes it. */
const plainRow = () =>
	rows().find((row) =>
		row.matches(
			':not([data-disabled]):not([data-focused]):not([data-highlighted]):not([aria-selected="true"]):not([aria-checked="true"]):not([aria-haspopup])'
		)
	)!;

/** What a person sees of an element and of its content. */
function paint(element: Element): string {
	return [element, ...element.querySelectorAll('*')]
		.map((part) => {
			const style = getComputedStyle(part);
			const outline =
				style.outlineStyle === 'none' || parseFloat(style.outlineWidth) === 0
					? 'no outline'
					: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`;
			const { boxShadow, borderColor, backgroundColor, color, opacity } = style;
			return [outline, boxShadow, borderColor, backgroundColor, color, opacity].join();
		})
		.join('|');
}

/** The centre of an element on the screen. The test is in a frame of the page of the runner. */
function onScreen(element: Element) {
	const box = element.getBoundingClientRect();
	const outer = window.frameElement?.getBoundingClientRect();
	const scale = outer ? outer.width / window.innerWidth : 1;
	return {
		x: (outer?.left ?? 0) + (box.left + box.width / 2) * scale,
		y: (outer?.top ?? 0) + (box.top + box.height / 2) * scale
	};
}

/**
 * Holds a finger on an element and reads it, then takes the finger off with no click. `read` gives
 * the look during the press.
 */
async function press<T>(element: Element, read: (element: Element) => T) {
	// `nearest`: a scroll of the page closes a list.
	element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	await frame();
	const box = element.getBoundingClientRect();
	const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
	expect(element.contains(hit), `${element.outerHTML.slice(0, 120)} is under other content`).toBe(
		true
	);
	const before = paint(element);
	await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [onScreen(element)] });
	let changed = false;
	for (let count = 0; count < 20 && !changed; count++) {
		await frame();
		changed = paint(element) !== before;
	}
	const look = read(element);
	await send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
	await frame();
	return { changed, look };
}

async function open(demo: string, opens: Opens) {
	if (opens === 'select') {
		await userEvent.click(await first('[data-select-trigger]'));
	} else if (opens === 'combobox') {
		await userEvent.click(await first('input'));
	} else if (opens === 'mention') {
		const field = (await first('textarea, input')) as HTMLInputElement;
		await userEvent.click(field);
		field.setSelectionRange(field.value.length, field.value.length);
		await userEvent.keyboard(demo === 'mention/input' ? '@' : ' @');
	} else if (opens === 'menu' || opens === 'submenu') {
		await userEvent.click(await first('[aria-haspopup="menu"]'));
		await first(ROWS);
		if (opens === 'submenu') {
			await userEvent.click(await first('[role="menu"] [aria-haspopup]'));
			await expect
				.poll(() => all('[role="menu"], [role="listbox"]').filter(shown).length)
				.toBeGreaterThan(1);
		}
	} else if (opens === 'context') {
		await userEvent.click(await first('[data-context-trigger]'), { button: 'right' });
	} else if (opens === 'menubar') {
		await userEvent.click(await first('[role="menubar"] [role="menuitem"]'));
		await expect.poll(() => all('[role="menu"]').filter(shown).length).toBe(1);
	} else if (opens === 'composer') {
		await userEvent.click(await first('[aria-label="Mention a person"]'));
	} else if (opens === 'command') {
		await userEvent.click(await first('[aria-haspopup="dialog"]'));
	}
	await first(ROWS);
	await frame();
}

/** The fields that take text. */
const fields = () =>
	all(
		'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]'
	).filter((field) => shown(field) && field.offsetWidth > 2);

const themes = ['light', 'dark'] as const;
const setTheme = (theme: string) =>
	document.documentElement.classList.toggle('dark', theme === 'dark');

describe('the demos of a family', () => {
	it('are all in this test', () => {
		const found = (pattern: RegExp) =>
			Object.entries(sources)
				.filter(([, code]) => pattern.test(code))
				.map(([path]) => name(path));
		const items =
			/<(Select|ComboBox|Autocomplete|Mention|ListBox|TransferList|Menu|Menubar|Command)\.(Item|CheckboxItem|RadioItem)\b/;

		expect(found(items).sort()).toEqual(Object.keys(lists).sort());
		expect(found(/<Select\.Trigger\b/).sort()).toEqual([...selects].sort());
		expect(found(/\.BodyCell\b/).sort()).toEqual(Object.keys(calendars).sort());
	});
});

// A field can be in a demo of any page, also of one with no family.
describe.runIf(chromium)('the text fields on a touch screen', () => {
	const withFields = Object.entries(sources)
		.filter(([, code]) =>
			/<(input|textarea|Input|[A-Za-z]+\.(Input|Textarea|Segments?|[A-Za-z]*Field)|Composer\.Content)\b/.test(
				code
			)
		)
		.map(([path]) => name(path));

	it.each(withFields)('%s: text that does not zoom', async (demo) => {
		setTheme('light');
		await render(await load(demo));
		await frame();
		await frame();
		try {
			// A tablet zooms too, and it gets the classes of the wider screens.
			for (const width of [390, 768]) {
				await page.viewport(width, 800);
				const fields = all(
					'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="range"], [type="file"]), textarea, [contenteditable="true"]'
				).filter((field) => !field.closest('[aria-hidden="true"]'));
				for (const field of fields) {
					expect(
						parseFloat(getComputedStyle(field).fontSize),
						`${field.getAttribute('aria-label') ?? field.tagName} at ${width}px`
					).toBeGreaterThanOrEqual(16);
				}
			}
		} finally {
			await page.viewport(390, 800);
		}
	});
});

describe.runIf(chromium)('the lists of options on a phone', () => {
	describe.each(Object.entries(lists))('%s', (demo, opens) => {
		it('rows for a finger, text that does not zoom, and a panel on the screen', async () => {
			setTheme('light');
			await render(await load(demo));
			for (const field of fields()) {
				expect(parseFloat(getComputedStyle(field).fontSize)).toBeGreaterThanOrEqual(16);
			}
			await open(demo, opens);
			for (const field of fields()) {
				expect(parseFloat(getComputedStyle(field).fontSize)).toBeGreaterThanOrEqual(16);
			}
			for (const row of rows()) {
				expect(row.offsetHeight, row.textContent!.trim()).toBeGreaterThanOrEqual(40);
			}
			// A list that opens over the page stays on it. A list in the page scrolls with the page.
			if (opens === 'inline') return;
			for (const panel of all('[role="menu"], [role="listbox"]').filter(shown)) {
				const box = (
					panel.closest('[data-state], [role="presentation"]') ?? panel
				).getBoundingClientRect();
				expect(box.left).toBeGreaterThanOrEqual(0);
				expect(box.right).toBeLessThanOrEqual(window.innerWidth);
				expect(box.top).toBeGreaterThanOrEqual(0);
				expect(box.bottom).toBeLessThanOrEqual(window.innerHeight);
			}
		});

		it.each(themes)('%s: a press and the keyboard show on a row', async (theme) => {
			setTheme(theme);
			await render(await load(demo));
			await open(demo, opens);
			const row = plainRow();
			const { changed } = await press(row, () => null);
			expect(changed, `press on ${row.textContent!.trim()}`).toBe(true);

			// The row that the keys are on, and the same row when they leave it.
			if (opens === 'inline') {
				// The field of an Autocomplete and of a Command moves the keys of its list. The one of
				// a filter does not.
				const option = await first('[role="listbox"] [role="option"]');
				(/^(autocomplete|command)/.test(demo) ? fields()[0] : option).focus();
			}
			const marked = () =>
				rows().find((item) =>
					item.matches('[data-highlighted], [data-focus-visible], [data-focused]')
				);
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(marked, { timeout: 5000 }).toBeDefined();
			const reached = marked()!;
			await frame();
			const on = paint(reached);
			await userEvent.keyboard('{ArrowDown}');
			await frame();
			// The press can leave the keys near the end of a short list: then they go up.
			if (paint(reached) === on) await userEvent.keyboard('{ArrowUp}');
			await expect.poll(() => paint(reached) !== on, { timeout: 5000 }).toBe(true);
		});
	});

	it('has a first open for each popup', () => {
		// A context menu opens at the finger, an action sheet at the bottom of the screen and a
		// command menu at its top.
		const popups = Object.keys(lists).filter(
			(demo) =>
				lists[demo] !== 'inline' &&
				!['menu/context', 'menu/action-sheet', 'command/hero'].includes(demo)
		);
		expect(Object.keys(firstOpen).sort()).toEqual(popups.sort());
	});

	const openings = Object.entries(firstOpen).flatMap(([demo, { screen, keyboard }]) => [
		{ demo, height: 800, place: screen },
		...(keyboard ? [{ demo, height: 500, place: keyboard }] : [])
	]);

	it.each(openings)(
		'$demo at $height px: the popup opens on its side and a long list shows a cut row',
		async ({ demo, height, place: [top, side] }) => {
			const opens = lists[demo];
			await page.viewport(390, height);
			setTheme('light');
			try {
				const screen = await render(await load(demo));
				const trigger = await first(anchors[opens]!);
				screen.container.style.marginTop = `${top - trigger.getBoundingClientRect().top}px`;
				await frame();
				await open(demo, opens);
				const anchor =
					opens === 'submenu' ? all('[role="menu"] [aria-haspopup]').find(shown)! : trigger;
				const popup = all('[style*="--available-height"]')
					.filter((element) => shown(element) && element.style.position === 'fixed')
					.at(-1)!;
				const middle = (element: Element) => {
					const box = element.getBoundingClientRect();
					return box.top + box.height / 2;
				};
				await expect
					.poll(() => (middle(popup) > middle(anchor) ? 'below' : 'above'), { timeout: 5000 })
					.toBe(side);

				const box = popup.getBoundingClientRect();
				expect(box.top).toBeGreaterThanOrEqual(0);
				expect(box.bottom).toBeLessThanOrEqual(height);
				// Ten rows of 27px were 280px: a popup that is no taller never changes its side.
				if (rows().length >= 10) expect(box.height).toBeLessThanOrEqual(280);

				const scroller = [popup, ...all('*', popup)].find(
					(element) =>
						element.scrollHeight > element.clientHeight + 1 &&
						/auto|scroll/.test(getComputedStyle(element).overflowY)
				);
				if (!scroller || height < 800) return;
				const edge = Math.min(scroller.getBoundingClientRect().bottom, box.bottom);
				const cut = rows()
					.map((row) => row.getBoundingClientRect())
					.find((row) => row.top < edge && row.bottom > edge);
				expect(cut, 'no row is cut').toBeDefined();
				const seen = (edge - cut!.top) / cut!.height;
				expect(seen).toBeGreaterThanOrEqual(0.3);
				expect(seen).toBeLessThanOrEqual(0.7);
			} finally {
				await page.viewport(390, 800);
			}
		}
	);

	// The highlighted row is painted in the highlight colour, so its second text must be too.
	it('mention/input: the second text of the highlighted row reads in a contrast theme', async () => {
		const media = (value: string) =>
			send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value }] });
		await media('active');
		try {
			setTheme('light');
			await render(await load('mention/input'));
			await open('mention/input', 'mention');
			await expect.poll(() => rows().find((row) => row.matches('[data-focused]'))).toBeDefined();
			const row = rows().find((row) => row.matches('[data-focused]'))!;
			const parts = all('*', row);
			expect(parts.length).toBeGreaterThan(0);
			for (const part of parts) {
				expect(getComputedStyle(part).color).toBe(getComputedStyle(row).color);
			}
		} finally {
			await media('none');
		}
	});

	// The keyboard of a phone takes about half of the screen.
	it.each(['select/hero', 'combobox/hero', 'mention/input', 'mention/textarea', 'command/hero'])(
		'%s: the list fits and scrolls in a short screen',
		async (demo) => {
			await page.viewport(390, 400);
			setTheme('light');
			try {
				await render(await load(demo));
				await open(demo, lists[demo]);
				const row = rows()[0];
				let panel = row.parentElement!;
				const scrolls = () => /auto|scroll/.test(getComputedStyle(panel).overflowY);
				while (panel.parentElement && !scrolls()) panel = panel.parentElement;
				await expect.poll(() => panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(400);
				expect(panel.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
				const last = rows().at(-1)!;
				last.scrollIntoView({ block: 'nearest' });
				expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(400);
			} finally {
				await page.viewport(390, 800);
			}
		}
	);
});

describe.runIf(chromium)('the Select triggers on a phone', () => {
	describe.each(selects)('%s', (demo) => {
		it.each(themes)('%s: height, press and focus', async (theme) => {
			setTheme(theme);
			const screen = await render(await load(demo));
			const trigger = await first('[data-select-trigger]');
			expect(trigger.offsetHeight).toBeGreaterThanOrEqual(40);
			expect((await press(trigger, () => null)).changed, 'press').toBe(true);

			trigger.blur();
			const before = document.createElement('button');
			screen.container.prepend(before);
			before.focus();
			// A toolbar is one Tab stop: from any of its controls the arrow keys reach the others.
			const stop = () =>
				document.activeElement === trigger ||
				(trigger.closest('[role="toolbar"]')?.contains(document.activeElement) ?? false);
			for (let count = 0; count < 20 && !stop(); count++) await userEvent.tab();
			for (let count = 0; count < 8 && document.activeElement !== trigger; count++) {
				await userEvent.keyboard('{ArrowRight}');
			}
			expect(document.activeElement).toBe(trigger);
			await frame();
			await frame();
			const focused = paint(trigger);
			trigger.blur();
			await expect.poll(() => paint(trigger) !== focused).toBe(true);
		});
	});
});

const DAY = '[role="button"][data-date]:not([data-disabled]):not([data-outside-month])';
const days = () => all(DAY).filter(shown);
const plainDay = () =>
	days().filter((day) => !day.matches('[data-selected], [data-range-start], [data-range-end]'));
const fill = (element: Element) => {
	const style = getComputedStyle(element);
	return `${style.backgroundColor} ${style.color}`;
};
const ring = (element: Element) => {
	const style = getComputedStyle(element);
	return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} ${style.outlineOffset}`;
};

async function openCalendar(kind: 'inline' | 'picker') {
	if (days().length > 0) return;
	if (kind === 'picker') {
		await userEvent.click(await first('[aria-haspopup="dialog"]'));
	}
	await first(DAY);
	await frame();
}

/** The look of each state of a day. */
async function lookOfDays(demo: string, kind: 'inline' | 'picker') {
	const screen = await render(await load(demo));
	await openCalendar(kind);
	const look: Record<string, string> = {};

	const day = plainDay()[2];
	expect(day.offsetHeight).toBeGreaterThanOrEqual(40);
	// The colour of the number at rest is of each demo, thus only the background is compared.
	const pressed = await press(day, (element) => getComputedStyle(element).backgroundColor);
	expect(pressed.changed, 'press').toBe(true);
	look.press = pressed.look;

	const disabled = all('[role="button"][data-date][data-disabled]').find(shown);
	if (disabled) look.disabled = getComputedStyle(disabled).opacity;

	// The keyboard: from one day to the next one.
	day.focus();
	await userEvent.keyboard('{ArrowRight}');
	await expect.poll(() => all('[data-date][data-focus-visible]').length).toBeGreaterThan(0);
	const focused = document.activeElement as HTMLElement;
	await frame();
	look.focus = ring(focused);
	const on = paint(focused);
	focused.blur();
	await expect.poll(() => paint(focused) !== on).toBe(true);

	// The buttons that go to another month: an icon with a name in the language of the calendar.
	const month = all('button[aria-label]:not([aria-haspopup])').find(
		(button) =>
			shown(button) && button.querySelector('svg') && !button.matches(':disabled,[data-disabled]')
	)!;
	expect(month.offsetHeight, 'month button').toBeGreaterThanOrEqual(40);
	expect((await press(month, () => null)).changed, 'press on the month button').toBe(true);

	// Selected, and for a range the days between its ends.
	const range = demo.includes('range');
	const [start, end] = [plainDay()[0].dataset.date!, plainDay()[3].dataset.date!];
	const dayOf = (date: string) => all(`[role="button"][data-date="${date}"]`).find(shown)!;
	await userEvent.click(dayOf(start));
	await openCalendar(kind);
	if (range) await userEvent.click(dayOf(end));
	await openCalendar(kind);
	await expect.poll(() => dayOf(start).hasAttribute('data-selected')).toBe(true);
	(document.activeElement as HTMLElement).blur();
	await userEvent.unhover(dayOf(start));
	await frame();
	look.selected = fill(dayOf(start));
	expect(look.selected, 'selected').not.toBe(fill(plainDay().at(-1)!));
	if (range) {
		const between = all('[role="button"][data-in-range]').find(
			(element) => !element.matches('[data-range-start], [data-range-end]')
		)!;
		look.between = fill(between);
		expect(look.between, 'between').not.toBe(look.selected);
	}

	// A high contrast theme takes the backgrounds away: the selected day must still differ.
	await send('Emulation.setEmulatedMedia', {
		features: [{ name: 'forced-colors', value: 'active' }]
	});
	await frame();
	const forced = [fill(dayOf(start)), fill(plainDay().at(-1)!)];
	await send('Emulation.setEmulatedMedia', { features: [] });
	expect(forced[0], 'selected in forced colors').not.toBe(forced[1]);

	await screen.unmount();
	return look;
}

describe.runIf(chromium)('the days of a calendar on a phone', () => {
	const [reference] = Object.entries(calendars);

	// A fixed date for the page. Some demos stop at today or count from it: on 1 January the
	// calendar of a birth date has one day to press, and in the middle of a month the bounds of a
	// picker leave no other month to go to. On 25 June 2026 each calendar can select four days in a
	// row from a Monday, the calendar of a birth date has days that it cannot select, and the bounds
	// of a picker go into July. Only `Date` is fixed, and the timers run as usual.
	beforeAll(() => {
		vi.setSystemTime(new Date(2026, 5, 25, 12));
	});
	afterAll(() => {
		vi.useRealTimers();
	});

	describe.each(themes)('%s', (theme) => {
		// The look of the reference, read one time for each theme.
		let expected: Record<string, string> | undefined;

		it.each(Object.entries(calendars))('%s: looks as the other days', async (demo, kind) => {
			setTheme(theme);
			const look = await lookOfDays(demo, kind);
			expected ??= demo === reference[0] ? look : await lookOfDays(...reference);
			for (const [state, value] of Object.entries(look)) {
				// The reference has no range, and at the end of a month it can have no disabled day.
				if (state in expected) expect(value, state).toBe(expected[state]);
			}
		});
	});
});

describe.runIf(chromium)('the buttons beside these fields on a phone', () => {
	const buttons = {
		'combobox/hero': 'button',
		'combobox/modes': 'button',
		// The crosses of its tags have their own measures, in `tag-field.test.ts`.
		'combobox/tags': 'button[aria-expanded]',
		'datepicker/hero': 'button[aria-haspopup="dialog"]',
		'datepicker/birth-date': 'button[aria-haspopup="dialog"]',
		'datepicker/bounds': 'button[aria-haspopup="dialog"]',
		'daterangepicker/hero': 'button[aria-haspopup="dialog"]',
		'daterangepicker/bounds': 'button[aria-haspopup="dialog"]',
		'field/controls': 'button[aria-haspopup="dialog"]',
		'transfer-list/filter': 'button',
		'sortable/move-to': 'button[aria-haspopup="menu"]',
		'kanban/board': 'button[aria-haspopup="menu"]'
	};

	it.each(Object.entries(buttons))('%s: large, apart and with a press', async (demo, selector) => {
		setTheme('light');
		await render(await load(demo));
		// A field with text shows its clear button.
		const text = all<HTMLInputElement>('input').find(shown);
		if (text && demo.startsWith('combobox')) {
			await userEvent.click(text);
			await userEvent.click(await first('[role="option"]'));
		} else if (text && demo === 'transfer-list/filter') {
			await userEvent.fill(text, 'a');
		}
		(document.activeElement as HTMLElement | null)?.blur();
		const found = all(selector).filter(shown);
		expect(found.length).toBeGreaterThan(0);
		const boxes = found.map((button) => button.getBoundingClientRect());
		for (const [index, button] of found.entries()) {
			const label = button.getAttribute('aria-label') ?? button.textContent!.trim();
			expect(boxes[index].width, label).toBeGreaterThanOrEqual(40);
			expect(boxes[index].height, label).toBeGreaterThanOrEqual(40);
			if (!button.matches(':disabled,[aria-disabled="true"],[data-disabled]')) {
				expect((await press(button, () => null)).changed, `press on ${label}`).toBe(true);
			}
			for (const other of boxes.slice(index + 1)) {
				const apart =
					boxes[index].right <= other.left + 0.5 ||
					other.right <= boxes[index].left + 0.5 ||
					boxes[index].bottom <= other.top + 0.5 ||
					other.bottom <= boxes[index].top + 0.5;
				expect(apart, label).toBe(true);
			}
		}
	});
});
