// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import BreadcrumbsTest from './breadcrumbs-test.svelte';
import BreadcrumbsCollapseTest from './breadcrumbs-collapse-test.svelte';

describe('Breadcrumbs SSR', () => {
	it('renders the landmark, the list and the current page before hydration', () => {
		const { body } = render(BreadcrumbsTest, { props: { locale: 'fr-FR' } });
		expect(body).toContain('<nav');
		expect(body).toContain(`aria-label="Fil d'Ariane"`);
		expect(body).toContain('<ol');
		expect(body).toContain('aria-current="page"');
		expect(body).toContain('aria-hidden="true"');
	});

	it('folds a long trail, though the items come after the root', () => {
		const { body } = render(BreadcrumbsCollapseTest, { props: { maxItems: 3 } });
		expect(body.match(/data-breadcrumbs-item=/g)).toHaveLength(3);
		expect(body).toMatch(/<nav[^>]*data-collapsed="true"/);
		expect(body).toContain('data-testid="ellipsis"');
		expect(body.match(/<nav/g)).toHaveLength(1);
	});

	it('does not fold a trail that fits', () => {
		const { body } = render(BreadcrumbsCollapseTest, { props: { maxItems: 5 } });
		expect(body.match(/data-breadcrumbs-item=/g)).toHaveLength(5);
		expect(body).not.toContain('data-collapsed');
	});
});
