import { afterEach, describe, expect, it } from 'vitest';
import { hideOutside } from './aria-hide-outside.js';

/**
 * A surface opened from inside a modal is portalled to `<body>` after the modal. It must stay
 * reachable whatever its role: the exemption keys on `data-top-layer`, not on `role="dialog"`.
 */

function append(html: string): HTMLElement {
	const holder = document.createElement('div');
	holder.innerHTML = html;
	const element = holder.firstElementChild as HTMLElement;
	document.body.append(element);
	return element;
}

const created: HTMLElement[] = [];
function make(html: string): HTMLElement {
	const element = append(html);
	created.push(element);
	return element;
}

afterEach(() => {
	created.splice(0).forEach((element) => element.remove());
});

describe('hideOutside and top layers with no dialog role', () => {
	it('keeps a role=presentation top layer that is added while the modal is active', async () => {
		const modal = make('<div role="dialog" id="m">modal</div>');
		const page = make('<main>page</main>');
		const { restore } = hideOutside([modal]);
		const panel = make('<div role="presentation" data-top-layer="">options</div>');
		await Promise.resolve();
		await new Promise((resolve) => setTimeout(resolve));

		expect(page.hasAttribute('inert')).toBe(true);
		expect(panel.hasAttribute('inert')).toBe(false);
		expect(panel.getAttribute('aria-hidden')).toBeNull();
		restore();
	});

	it('hides a role=presentation panel without the marker (the old behavior this guards against)', async () => {
		const modal = make('<div role="dialog">modal</div>');
		const { restore } = hideOutside([modal]);
		const panel = make('<div role="presentation">options</div>');
		await new Promise((resolve) => setTimeout(resolve));
		expect(panel.hasAttribute('inert')).toBe(true);
		restore();
	});

	it('keeps a top layer that already follows the modal when the walk runs', () => {
		// Opened from inside the modal in the frame before the hide: an input that opens on focus.
		const modal = make('<div role="dialog">modal</div>');
		const panel = make('<div role="presentation" data-top-layer="">options</div>');
		const wrapper = make('<div style="display: contents;"><div role="tooltip">tip</div></div>');
		const { restore } = hideOutside([modal]);

		expect(panel.hasAttribute('inert')).toBe(false);
		expect(wrapper.hasAttribute('inert')).toBe(false);
		restore();
	});

	it('hides a top layer that precedes the modal: it sits below it', () => {
		const below = make('<div role="presentation" data-top-layer="">older</div>');
		const modal = make('<div role="dialog">modal</div>');
		const { restore } = hideOutside([modal]);

		expect(below.hasAttribute('inert')).toBe(true);
		restore();
		expect(below.hasAttribute('inert')).toBe(false);
	});
});
