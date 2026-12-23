/** The value of the panel in view, from its text. */
export function panelOf(container: Element): string | undefined {
	return container
		.querySelector('[data-stepper-content]:not([hidden], [data-exiting])')
		?.textContent?.trim()
		.replace(/^Panel /, '');
}

/** The state of each step, in the order of the page. */
export function statesOf(container: Element): (string | null)[] {
	return [...container.querySelectorAll('[data-stepper-item]')].map((item) =>
		item.getAttribute('data-state')
	);
}

export function triggersOf(container: Element): HTMLButtonElement[] {
	return [...container.querySelectorAll<HTMLButtonElement>('[data-stepper-trigger]')];
}

export function textOf(container: Element, testId: string): string {
	return container
		.querySelector(`[data-testid="${testId}"]`)!
		.textContent!.replace(/\s+/g, ' ')
		.trim();
}
