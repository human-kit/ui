import { userEvent } from 'vitest/browser';

/**
 * Whether a press on a button gives it the focus. Chrome and Firefox do; Safari does not: the
 * focus stays where it was. A test that pressed a button and expected the focus on it is a test
 * of the engine, and a person in Safari sees the right thing all the same.
 */
export async function pressFocusesButtons(): Promise<boolean> {
	const probe = document.createElement('button');
	probe.textContent = 'probe';
	document.body.append(probe);
	try {
		await userEvent.click(probe);
		return document.activeElement === probe;
	} finally {
		probe.remove();
	}
}
