import { flushSync, mount, unmount } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import FocusWithinTest from './focus-within-test.svelte';

/** A place for the picker in which `document.activeElement` of the page is not the segment. */
const PLACES = {
	'a shadow root'() {
		const host = document.body.appendChild(document.createElement('div'));
		return { host, target: host.attachShadow({ mode: 'open' }) as ParentNode & Node };
	},
	'an iframe'() {
		const host = document.body.appendChild(document.createElement('iframe'));
		return { host, target: host.contentDocument!.body as ParentNode & Node };
	}
};

describe.each(Object.entries(PLACES))('the focus of a picker in %s', (_, place) => {
	it.each(['date', 'range', 'time'] as const)('%s picker', async (picker) => {
		const { host, target } = place();
		const onblur = vi.fn();
		const app = mount(FocusWithinTest, { target: target as Element, props: { picker, onblur } });
		flushSync();
		try {
			const group = target.querySelector('[role="group"]')!;
			const [first, second] = target.querySelectorAll<HTMLElement>('[role="spinbutton"]');
			first.focus();
			await expect.poll(() => group.getAttribute('data-focus-within')).toBe('true');
			expect(group.getAttribute('tabindex')).toBe('-1');

			await userEvent.keyboard('{ArrowRight}');
			await expect.poll(() => second.getAttribute('data-focused')).toBe('true');
			expect(group.getAttribute('data-focus-within')).toBe('true');
			expect(onblur).not.toHaveBeenCalled();

			second.blur();
			await expect.poll(() => group.getAttribute('data-focus-within')).toBeNull();
			if (picker !== 'time') expect(onblur).toHaveBeenCalledTimes(1);
		} finally {
			await unmount(app);
			host.remove();
		}
	});
});
