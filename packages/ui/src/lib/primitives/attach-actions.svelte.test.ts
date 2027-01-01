import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AttachActionsTest from './attach-actions-test.svelte';

async function setup() {
	const log: string[] = [];
	const values = $state({ shown: true, first: 1, second: 1 });
	await render(AttachActionsTest, { values, log: (entry: string) => log.push(entry) });
	const change = (next: Partial<typeof values>) => {
		log.length = 0;
		flushSync(() => Object.assign(values, next));
		return [...log];
	};
	return { log, change };
}

describe('attachActions', () => {
	it('sets each action up one time and gives it only its own new options', async () => {
		const { log, change } = await setup();
		expect(log).toEqual(['a setup 1 1', 'b setup 1 1', 'c setup']);
		expect(change({ first: 2 })).toEqual(['a update 2']);
		// The setup of `a` also read `second`: that must not start the actions again.
		expect(change({ second: 2 })).toEqual(['b update 2']);
	});

	it('ends the actions in the order in which they started', async () => {
		expect((await setup()).change({ shown: false })).toEqual(['a destroy', 'b destroy']);
	});
});
