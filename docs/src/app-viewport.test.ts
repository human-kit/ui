import { describe, it, expect } from 'vitest';
import page from './app.html?raw';

describe('app.html viewport', () => {
	it('lets the on-screen keyboard resize the page', () => {
		// Without it, Android Chrome only shrinks the visual viewport. The `vh` units and the fixed
		// panels, such as the search dialog, then go on to reach under the keyboard.
		expect(page).toMatch(/name="viewport"[^>]*interactive-widget=resizes-content/s);
	});
});
