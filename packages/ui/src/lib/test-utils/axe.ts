import axe from 'axe-core';

/**
 * Runs axe on the whole document and returns the violations as one readable string, or an empty
 * string. Rules that need a full page (landmarks, a page title, region) are off: a component test
 * has no page.
 */
export async function axeViolations(context: Element | Document = document): Promise<string> {
	const result = await axe.run(context, {
		rules: {
			region: { enabled: false },
			'page-has-heading-one': { enabled: false },
			'landmark-one-main': { enabled: false },
			'document-title': { enabled: false },
			'html-has-lang': { enabled: false },
			// The color of a component depends on the theme of the app, not on the component.
			'color-contrast': { enabled: false },
			// The visible text of a headless component is the text of the app. Fixtures give text that
			// differs from the name on purpose, or put a number or a count beside it.
			'label-content-name-mismatch': { enabled: false }
		}
	});
	return result.violations
		.map(
			(violation) =>
				`${violation.id}: ${violation.help}\n` +
				violation.nodes.map((node) => `  ${node.target.join(' ')}`).join('\n')
		)
		.join('\n');
}
