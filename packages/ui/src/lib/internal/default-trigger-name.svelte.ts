/** What inside a trigger gives it a name besides its text: an image with an `alt`, an `aria-label`. */
const NAMING_CONTENT = 'img[alt]:not([alt=""]), [aria-label], [aria-labelledby]';

function contentNamesItself(button: HTMLElement): boolean {
	return (button.textContent ?? '').trim() !== '' || button.querySelector(NAMING_CONTENT) !== null;
}

/**
 * Tells a picker trigger whether it needs a default name: only a trigger whose content has no
 * name of its own does (an icon without text). It is unknown until the button is in the page, so
 * the server renders no default for a trigger whose content it cannot see, and it follows the
 * content afterwards: a trigger that is empty and later shows the chosen date has the date as its
 * name, and the default goes away.
 */
export function createDefaultTriggerName(getButton: () => HTMLElement | null) {
	let named = $state<boolean | null>(null);

	$effect(() => {
		const button = getButton();
		if (!button) {
			named = null;
			return;
		}
		const read = () => {
			named = contentNamesItself(button);
		};
		read();
		const observer = new MutationObserver(read);
		observer.observe(button, {
			childList: true,
			subtree: true,
			characterData: true,
			attributes: true,
			attributeFilter: ['alt', 'aria-label', 'aria-labelledby']
		});
		return () => observer.disconnect();
	});

	return {
		get needsName() {
			return named === false;
		}
	};
}
