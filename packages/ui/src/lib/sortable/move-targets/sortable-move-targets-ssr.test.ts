// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import SortableMoveTargetsTest from './sortable-move-targets-test.svelte';

describe('Sortable.MoveTargets SSR', () => {
	it('renders the name of the trigger in the locale, and no target before hydration', () => {
		const { body } = render(SortableMoveTargetsTest);

		expect(body).toContain('aria-label="Move options for Apple"');
		expect(body).toContain('aria-label="Move options for Xigua"');
		// The menu is closed on the server.
		expect(body).not.toContain('role="menu"');
		expect(body).not.toContain('Move up');
	});

	it('renders an empty set of buttons, with the name in the locale', () => {
		const { body } = render(SortableMoveTargetsTest, {
			props: { mode: 'buttons', locale: 'de-DE' }
		});

		expect(body).toContain('aria-label="Verschiebeoptionen für Banana"');
		expect(body).not.toContain('data-kind=');
	});

	it('gives a name without the item when the item has no label', () => {
		const { body } = render(SortableMoveTargetsTest, {
			props: { mode: 'buttons', withLabels: false, locale: 'fr-FR' }
		});

		expect(body).toContain('aria-label="Options de déplacement"');
	});
});
