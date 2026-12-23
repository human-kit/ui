import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import StepperElementsTest from './stepper-elements-test.svelte';

const PARTS = ['root', 'list', 'item', 'trigger', 'content'];

describe('the element of a part, through a component of the consumer', () => {
	it.each([undefined, null])('comes for a binding that starts as %s', async (first) => {
		const elements = $state(
			Object.fromEntries(PARTS.map((name) => [name, first as HTMLElement | null | undefined]))
		);
		const screen = await render(StepperElementsTest, { elements });
		for (const name of PARTS) expect(elements[name]?.dataset.testid).toBe(name);
		await screen.unmount();
		for (const name of PARTS) expect(elements[name], name).toBeNull();
	});
});
