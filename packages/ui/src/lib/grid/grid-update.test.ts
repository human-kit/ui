import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import type { GridApi } from './index.js';
import Update from './grid-update-test.svelte';

const handle = () =>
	(window as unknown as { updated: () => { grid: GridApi; sort?: unknown } }).updated();
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')];
const clients = () =>
	rows()
		.sort((a, b) => Number(a.ariaRowIndex) - Number(b.ariaRowIndex))
		.map((r) => r.firstElementChild!.textContent);
const click = (name: string) => userEvent.click(page.getByRole('button', { name }));

describe('Grid when a prop changes', () => {
	it('does not read all the rows again for a prop that does not change them', async () => {
		const calls = { section: 0, disabled: 0 };
		render(Update, { calls });
		await frame();
		const before = { ...calls };
		await click('Rename');
		await frame();
		expect(page.getByRole('grid', { name: 'Sales' }).element()).toBeTruthy();
		expect(calls).toEqual(before);
	});

	it('reads the rows again when `disabledKeys` changes', async () => {
		const calls = { section: 0, disabled: 0 };
		render(Update, { calls });
		await frame();
		const before = calls.disabled;
		await click('Lock');
		await frame();
		expect(calls.disabled).toBeGreaterThan(before);
		expect(
			rows()
				.find((r) => r.dataset.key === '2')!
				.getAttribute('aria-disabled')
		).toBe('true');
	});

	it('sorts again, without a new read, when the accessor of the sort column changes', async () => {
		const calls = { section: 0, disabled: 0 };
		render(Update, { calls });
		await frame();
		handle().grid.setSort({ column: 'signed', direction: 'ascending' });
		await frame();
		expect(clients().slice(1)).toEqual(['Grace', 'Ada']);
		const before = { ...calls };
		await click('Reverse');
		await frame();
		expect(clients().slice(1)).toEqual(['Ada', 'Grace']);
		expect(calls).toEqual(before);
	});

	it('gives a section row only the functions of a section row', async () => {
		render(Update, { calls: { section: 0, disabled: 0 } });
		await frame();
		const [group, line] = rows().sort((a, b) => Number(a.ariaRowIndex) - Number(b.ariaRowIndex));
		expect(group.classList.contains('group-group')).toBe(true);
		expect(group.classList.contains('line-group')).toBe(false);
		expect(group.dataset.group).toBe('Group');
		expect(group.dataset.client).toBeUndefined();
		expect(line.classList.contains('line-row')).toBe(true);
		expect(line.dataset.client).toBe('Ada');
		expect(line.dataset.group).toBeUndefined();
	});

	it('does not warn about proxies for a sort that has no `bind:`', async () => {
		const warn = vi.spyOn(console, 'warn');
		render(Update, { calls: { section: 0, disabled: 0 }, unbound: true });
		await frame();
		const sort = document.querySelector<HTMLElement>('[data-grid-header] button')!;
		sort.click();
		await frame();
		sort.click();
		await frame();
		expect(sort.closest('[role="columnheader"]')!.getAttribute('aria-sort')).toBe('descending');
		expect(warn.mock.calls.join(' ')).not.toContain('state_proxy_equality_mismatch');
		warn.mockRestore();
	});
});
