import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import PendingTest from './pending-announcement-test.svelte';

const CASES = [
	{ kind: 'button', locale: 'en-US', says: 'Save, pending' },
	{ kind: 'button', locale: 'es-CO', says: 'Save, en curso' },
	{ kind: 'combobox', locale: 'en-US', says: 'Show options, pending' },
	{ kind: 'combobox', locale: 'es-CO', says: 'Mostrar opciones, en curso' }
] as const;

/** Makes the control pending, and gives what the announcer says. */
async function announce(kind: 'button' | 'combobox', locale?: string) {
	const screen = await render(PendingTest, { kind, locale });
	await screen.getByTestId('start').click();
	return () => document.querySelector('[data-live-announcer]')?.textContent;
}

describe('the announcement of the pending state', () => {
	it.each(CASES)('$kind says it in $locale', async ({ kind, locale, says }) => {
		await expect.poll(await announce(kind, locale)).toBe(says);
	});

	it.each(['button', 'combobox'] as const)(
		'%s says it in English without a locale',
		async (kind) => {
			const name = kind === 'button' ? 'Save' : 'Show options';
			await expect.poll(await announce(kind)).toBe(`${name}, pending`);
		}
	);

	it('says the word of the locale that the provider has now', async () => {
		const screen = await render(PendingTest, { kind: 'button', locale: 'en-US' });
		await screen.rerender({ locale: 'de-DE' });
		await screen.getByTestId('start').click();
		await expect
			.poll(() => document.querySelector('[data-live-announcer]')?.textContent)
			.toBe('Save, läuft');
	});
});
