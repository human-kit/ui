import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Wide from './grid-fixed-wide-test.svelte';

const sources = import.meta.glob<string>(['./**/*.svelte', '!./**/*-test.svelte'], {
	query: '?raw',
	import: 'default',
	eager: true
});
/** The class that gives each component of the library its look. All of them are in `parts/look.svelte`. */
const LOOKS: Record<string, string> = {
	'Button.Root': 'hkg-btn',
	'Menu.Content': 'hkg-menu',
	'Menu.Item': 'hkg-item',
	'Menu.CheckboxItem': 'hkg-item',
	'Menu.RadioItem': 'hkg-item',
	'Menu.SubmenuTrigger': 'hkg-item',
	'Menu.Separator': 'hkg-line',
	'Select.Trigger': 'hkg-select',
	'Select.Popover': 'hkg-options',
	'Select.Item': 'hkg-option',
	'ComboBox.Popover': 'hkg-options',
	'ComboBox.Item': 'hkg-option',
	'Mention.Popup': 'hkg-options',
	'Mention.Item': 'hkg-option',
	'Checkbox.Root': 'hkg-box',
	'Switch.Root': 'hkg-switch',
	'Switch.Thumb': 'hkg-thumb',
	'Dialog.Overlay': 'hkg-overlay',
	'Dialog.Content': 'hkg-modal',
	'Dialog.Title': 'hkg-title',
	'Drawer.Overlay': 'hkg-sheet-back',
	'Drawer.Content': 'hkg-sheet'
};
/** A button inside of a different control: the `x` of a group level. */
const OWN = ['hkg-gp-remove'];

describe('the controls of the modules of the grid', () => {
	it('use the one look, and no module draws its own', () => {
		const wrong: string[] = [];
		let seen = 0;
		for (const [file, source] of Object.entries(sources))
			for (const [, name, attributes] of source.matchAll(
				/<((?:[A-Z]\w+)\.\w+)((?:[^>"'{]|"[^"]*"|\{(?:[^{}]|\{[^{}]*\})*\}|=>)*)>/g
			)) {
				const look = LOOKS[name];
				const given = attributes.match(/class="([^"]*)"/)?.[1] ?? '';
				if (look) seen++;
				if (!look || given.split(' ').includes(look)) continue;
				if (OWN.some((own) => given.includes(own))) continue;
				wrong.push(`${file}: <${name} class="${given}">`);
			}
		expect(wrong).toEqual([]);
		expect(seen).toBeGreaterThan(60);
	});

	it('gives a pinned cell a drawing of its own only while the columns scroll', async () => {
		const { container } = render(Wide);
		const grid = container.querySelector<HTMLElement>('[role="grid"]')!;
		const drawn = () =>
			[...grid.querySelectorAll<HTMLElement>('[data-pinned]')].filter(
				(cell) => getComputedStyle(cell).willChange === 'transform'
			).length;
		await expect.poll(() => grid.querySelectorAll('[data-pinned]').length).toBeGreaterThan(10);
		expect(drawn()).toBe(0);
		grid.scrollTop = 100;
		await new Promise((done) => setTimeout(done, 60));
		expect(drawn()).toBe(0);
		grid.scrollLeft = 600;
		await expect.poll(drawn).toBeGreaterThan(0);
		// Each pinned cell in view stays at its edge, also in the rows that come later.
		await expect.poll(drawn).toBe(0);
		grid.scrollTop = 300;
		await new Promise((done) => setTimeout(done, 60));
		const edge = grid.getBoundingClientRect().left;
		const lefts = [...grid.querySelectorAll('[data-grid-body] [data-pinned="left"]')].map((cell) =>
			Math.round(cell.getBoundingClientRect().left - edge)
		);
		expect(new Set(lefts)).toEqual(new Set([0]));
	});
});
