import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MeterTest from '../root/meter-test.svelte';
import { MeterLabel } from '../index.js';

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const labelledBy = () => byTestId('meter').getAttribute('aria-labelledby');

describe('Meter.Label', () => {
	it('names the meter, and a second label adds its id', async () => {
		await render(MeterTest, { secondLabel: 'on the server' });
		await expect.poll(labelledBy).toBe(`${byTestId('label').id} ${byTestId('label-2').id}`);
		expect(byTestId('label').tagName).toBe('SPAN');
	});

	it('follows a new id, and leaves the meter when it goes', async () => {
		const screen = await render(MeterTest, { labelId: 'first' });
		await expect.poll(labelledBy).toBe('first');
		await screen.rerender({ labelId: 'second' });
		await expect.poll(labelledBy).toBe('second');
		expect(byTestId('label').id).toBe('second');
		await screen.rerender({ label: null, 'aria-label': 'Disk' });
		await expect.poll(labelledBy).toBe(null);
		await expect.element(screen.getByRole('meter', { name: 'Disk' })).toBeInTheDocument();
	});

	it('gives way to an aria-labelledby of the consumer', async () => {
		await render(MeterTest, { 'aria-labelledby': 'outside' });
		expect(labelledBy()).toBe('outside');
	});

	it('rejects a label with no meter', async () => {
		await expect(render(MeterLabel)).rejects.toThrowError(
			/Meter.Label must be used within Meter.Root/
		);
	});
});
