import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import ServerLabelTest, { LABELLED, type Labelled } from './server-label-test.svelte';

const FIXTURE = 'src/lib/test-utils/server-label-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(async () => {
	if (app) await unmount(app);
	target?.remove();
	app = target = null;
});

async function setup(name: Labelled, props: Record<string, unknown> = {}) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, { name, ...props });
	document.body.append(target);
	const root = () => document.querySelector(LABELLED[name])!;
	const server = root().getAttribute('aria-labelledby');
	const warn = vi.spyOn(console, 'warn');
	app = hydrate(ServerLabelTest, { target, props: { name, ...props } });
	flushSync();
	expect(warn.mock.calls).toEqual([]);
	warn.mockRestore();
	const labels = [...document.querySelectorAll('[data-testid^="label-"]')].map((label) => label.id);
	return { server, labels, labelledBy: () => root().getAttribute('aria-labelledby'), root };
}

describe.each(Object.keys(LABELLED) as Labelled[])('%s, hydrated', (name) => {
	it('keeps the name that the server gave', async () => {
		const { server, labels, labelledBy, root } = await setup(name);
		expect(server).toBeTruthy();
		expect(labels).toEqual([server]);
		await expect.poll(labelledBy).toBe(server);
		expect(root().hasAttribute('aria-label')).toBe(false);
	});

	it('leaves no name of a label that is not there', async () => {
		const { labelledBy } = await setup(name, { labels: [] });
		await expect.poll(labelledBy).toBeNull();
	});

	it('takes the id that the consumer gives to the label', async () => {
		const { labelledBy } = await setup(name, { labels: [{ id: 'own' }] });
		await expect.poll(labelledBy).toBe('own');
	});
});

// The other components take one label.
describe.each(['Progress', 'CheckboxGroup', 'RadioGroup', 'Dialog', 'Drawer'] as const)(
	'%s with two labels, hydrated',
	(name) => {
		it('gives each one its own id, and the root the two', async () => {
			const { server, labels, labelledBy } = await setup(name, { labels: [{}, {}] });
			expect(labels[0]).toBe(server);
			expect(labels[1]).not.toBe(server);
			await expect.poll(labelledBy).toBe(labels.join(' '));
		});
	}
);
