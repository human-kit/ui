import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LatePropsTest from './late-props-test.svelte';

// Each part mounts without a prop to spread, so it renders its copy without `{...restProps}`.
const PARTS = {
	'Button.Root': '#plain button',
	'Button.Root (trigger copy)': '#trigger button',
	'Toggle.Root': '#toggle button',
	'ToggleGroup.Root': '#group > *',
	'Tabs.Tab': '#tabs [role="tab"]',
	'Tabs.Panel': '#tabs [role="tabpanel"]',
	'Collapsible.Root': '#collapsible > *',
	'Collapsible.Trigger': '#collapsible button',
	'Collapsible.Panel': '#collapsible [data-collapsible-panel]',
	'Accordion.Root': '#accordion > *',
	'Accordion.Item': '#accordion [data-accordion-item]',
	'Accordion.Header': '#accordion h3',
	'Accordion.Trigger': '#accordion button',
	'Accordion.Panel': '#accordion [data-accordion-panel]',
	'Slider.Root': '#slider > *',
	'Slider.Label': '#slider [data-slider-label]',
	'Slider.Output': '#slider output',
	'Slider.Track': '#slider [data-slider-track]',
	'Slider.Fill': '#slider [data-slider-fill]',
	'Slider.Thumb': '#slider [data-slider-thumb]'
};

// The parts that apply the props of the consumer by hand on the client, from the mount on.
// Each with an attribute that it renders itself, and its value.
const HOSTED_PARTS = {
	'Collapsible.Root': ['data-open', 'true'],
	'Collapsible.Trigger': ['data-open', 'true'],
	'Collapsible.Panel': ['data-open', 'true'],
	'Accordion.Root': ['data-orientation', 'vertical'],
	'Accordion.Item': ['data-open', 'true'],
	'Accordion.Header': ['data-open', 'true'],
	'Accordion.Trigger': ['data-open', 'true'],
	'Accordion.Panel': ['data-open', 'true'],
	'Slider.Root': ['data-orientation', 'horizontal'],
	'Slider.Label': ['data-orientation', 'horizontal'],
	'Slider.Output': ['data-orientation', 'horizontal'],
	'Slider.Track': ['data-orientation', 'horizontal'],
	'Slider.Fill': ['data-orientation', 'horizontal'],
	'Slider.Thumb': ['data-orientation', 'horizontal']
} as const;

function element(selector: string): HTMLElement {
	const found = document.querySelector<HTMLElement>(selector);
	if (!found) throw new Error(`No element for ${selector}`);
	return found;
}

describe('props whose names appear after the mount', () => {
	for (const [part, selector] of Object.entries(PARTS)) {
		// The root of a slider gives `aria-describedby` to its thumbs, not to itself.
		if (part === 'Slider.Root') continue;
		it(`${part} applies them, follows their value, and removes them`, async () => {
			const onfocus = vi.fn();
			const screen = await render(LatePropsTest);
			const node = element(selector);

			expect(node.hasAttribute('title')).toBe(false);

			await screen.rerender({
				extra: { title: 'Late', 'data-late': 'yes', 'aria-describedby': 'hint', onfocus }
			});
			// The same element: the part does not mount again.
			expect(element(selector)).toBe(node);
			expect(node.getAttribute('title')).toBe('Late');
			expect(node.getAttribute('data-late')).toBe('yes');
			expect(node.getAttribute('aria-describedby')).toBe('hint');
			node.dispatchEvent(new FocusEvent('focus'));
			expect(onfocus).toHaveBeenCalledTimes(1);

			await screen.rerender({ extra: { title: 'Later', onfocus } });
			expect(node.getAttribute('title')).toBe('Later');
			expect(node.hasAttribute('data-late')).toBe(false);
			expect(node.hasAttribute('aria-describedby')).toBe(false);

			await screen.rerender({ extra: {} });
			expect(node.hasAttribute('title')).toBe(false);
			node.dispatchEvent(new FocusEvent('focus'));
			expect(onfocus).toHaveBeenCalledTimes(1);
			// What the part renders itself is still there.
			expect(node.hasAttribute('data-late-props')).toBe(false);
		});
	}

	it('keeps the attributes that the trigger copy names, when they come and go', async () => {
		const screen = await render(LatePropsTest);
		const node = element('#trigger button');
		expect(node.getAttribute('aria-expanded')).toBe('false');

		await screen.rerender({ extra: { 'aria-haspopup': 'dialog', 'aria-expanded': true } });
		expect(node.getAttribute('aria-haspopup')).toBe('dialog');
		expect(node.getAttribute('aria-expanded')).toBe('true');

		await screen.rerender({ extra: {} });
		expect(node.hasAttribute('aria-haspopup')).toBe(false);
		expect(node.getAttribute('aria-expanded')).toBe('false');
	});

	for (const [part, [own, value]] of Object.entries(HOSTED_PARTS)) {
		it(`${part} applies the props given at the mount, and keeps its own attributes`, async () => {
			const onfocus = vi.fn();
			const screen = await render(LatePropsTest, {
				extra: { title: 'Early', [own]: 'nope', onfocus }
			});
			const node = element(PARTS[part as keyof typeof PARTS]);
			expect(node.getAttribute('title')).toBe('Early');
			// An attribute that the part renders itself wins over a prop of the same name.
			expect(node.getAttribute(own)).toBe(value);
			node.dispatchEvent(new FocusEvent('focus'));
			expect(onfocus).toHaveBeenCalledTimes(1);

			await screen.rerender({ extra: {} });
			expect(node.hasAttribute('title')).toBe(false);
			expect(node.getAttribute(own)).toBe(value);
		});
	}

	for (const part of ['Collapsible.Trigger', 'Accordion.Trigger'] as const) {
		it(`${part} calls the click handler of the consumer once`, async () => {
			// The parts around the trigger get the same handlers: keep where each call ran.
			const clicks: (EventTarget | null)[] = [];
			const pointerups: (EventTarget | null)[] = [];
			await render(LatePropsTest, {
				extra: {
					onclick: (event: Event) => clicks.push(event.currentTarget),
					onpointerup: (event: Event) => pointerups.push(event.currentTarget)
				}
			});
			const node = element(PARTS[part]);
			node.click();
			node.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
			expect(clicks.filter((target) => target === node)).toHaveLength(1);
			expect(pointerups.filter((target) => target === node)).toHaveLength(1);
		});
	}

	it('Accordion.Header keeps the props when its level changes its element', async () => {
		const screen = await render(LatePropsTest, { extra: { title: 'Heading' } });
		expect(element('#accordion h3').getAttribute('title')).toBe('Heading');

		await screen.rerender({ extra: { title: 'Heading' }, level: 2 });
		const heading = element('#accordion h2');
		expect(heading.getAttribute('title')).toBe('Heading');
		expect(heading.getAttribute('data-accordion-header')).toBe('true');
		expect(heading.querySelector('button')).not.toBeNull();

		await screen.rerender({ extra: { title: 'Changed' }, level: 2 });
		expect(heading.getAttribute('title')).toBe('Changed');
	});
});
