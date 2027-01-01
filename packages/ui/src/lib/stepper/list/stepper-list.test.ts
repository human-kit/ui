import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Fixture from '../root/stepper-test.svelte';

describe('Stepper.List', () => {
	it('is a list with a name and an axis', async () => {
		const { container } = await render(Fixture, { props: { root: { orientation: 'vertical' } } });
		const list = container.querySelector('ol')!;
		expect(list.getAttribute('role')).toBe('list');
		expect(list.getAttribute('aria-label')).toBe('Steps');
		expect(list.getAttribute('data-orientation')).toBe('vertical');
		expect(list.children).toHaveLength(3);
	});
});
