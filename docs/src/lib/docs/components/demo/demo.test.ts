import { describe, expect, it } from 'vitest';
import { createRawSnippet } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Demo from './demo.svelte';
// The styles of the site: the panel opens through its Tailwind classes.
import '../../../../app.css';

const source = { code: 'const answer = 42;', html: '<pre class="shiki">const answer = 42;</pre>' };
const children = createRawSnippet(() => ({
	render: () => `<span data-testid="preview">PREVIEW</span>`
}));

function codeTrigger(): HTMLElement {
	const el = [...document.querySelectorAll('button')].find((b) =>
		/Show code|Hide code/.test(b.textContent ?? '')
	);
	if (!el) throw new Error('no code trigger');
	return el;
}

describe('Demo', () => {
	it('renders the preview slot and a copy button', async () => {
		await render(Demo, { props: { source, children } });
		expect(document.querySelector('[data-testid="preview"]')?.textContent).toBe('PREVIEW');
		expect(document.querySelector('button[aria-label="Copy source code"]')).toBeTruthy();
	});

	it('toggles the source panel label when the code trigger is clicked', async () => {
		await render(Demo, { props: { source, children } });
		expect(codeTrigger().textContent).toContain('Show code');
		await userEvent.click(codeTrigger());
		await expect.poll(() => codeTrigger().textContent).toContain('Hide code');
	});

	it('shows the code once "Show code" is clicked, and hides it again', async () => {
		await render(Demo, { props: { source, children } });
		const code = () => document.querySelector<HTMLElement>('.demo-source pre.shiki');
		const panel = () => document.querySelector<HTMLElement>('.demo-source')!;

		await userEvent.click(codeTrigger());
		await expect.poll(() => code()?.textContent).toBe('const answer = 42;');
		await expect.poll(() => panel().hasAttribute('data-starting-style')).toBe(false);
		await expect.poll(() => getComputedStyle(panel()).opacity).toBe('1');
		await expect
			.poll(() => Math.round(panel().getBoundingClientRect().height))
			.toBe(Math.round(code()!.getBoundingClientRect().height));
		expect(code()!.getBoundingClientRect().height).toBeGreaterThan(0);
		await expect.element(code()!).toBeVisible();

		await userEvent.click(codeTrigger());
		await expect.poll(() => panel().hidden).toBe(true);

		await userEvent.click(codeTrigger());
		await expect.poll(() => panel().hasAttribute('data-starting-style')).toBe(false);
		await expect.poll(() => getComputedStyle(panel()).opacity).toBe('1');
		await expect.element(code()!).toBeVisible();
	});

	describe('a preview that is wider than its box', () => {
		const wide = createRawSnippet(() => ({
			render: () =>
				`<span data-testid="wide" style="display:block;flex:none;width:900px;height:40px">WIDE</span>`
		}));
		const narrow = createRawSnippet(() => ({
			render: () =>
				`<span data-testid="narrow" style="display:block;flex:none;width:80px;height:40px">NARROW</span>`
		}));
		const box = () => document.querySelector<HTMLElement>('[data-scroll-x]')!;

		it('starts at the left edge, so no part of it is out of reach, and it scrolls', async () => {
			const host = document.createElement('div');
			host.style.width = '320px';
			document.body.append(host);
			await render(Demo, { props: { source, children: wide }, target: host });
			await expect.poll(() => box().hasAttribute('data-scroll')).toBe(true);
			const left = box().getBoundingClientRect().left;
			const first = document.querySelector('[data-testid="wide"]')!.getBoundingClientRect().left;
			// Centred like `justify-content: center`, this would be 290px to the left of the box.
			expect(first).toBeGreaterThanOrEqual(left);
			expect(getComputedStyle(box()).overflowX).toBe('auto');
			expect(box().scrollWidth).toBeGreaterThan(box().clientWidth);
			host.remove();
		});

		it('shows the fade at the end that has more, and at the start after a scroll', async () => {
			const host = document.createElement('div');
			host.style.width = '320px';
			document.body.append(host);
			await render(Demo, { props: { source, children: wide }, target: host });
			const fade = () => box().parentElement!.style;
			await expect.poll(() => fade().getPropertyValue('--fade-end')).toBe('1');
			expect(fade().getPropertyValue('--fade-start')).toBe('0');
			box().scrollLeft = 200;
			await expect.poll(() => fade().getPropertyValue('--fade-start')).toBe('1');
			box().scrollLeft = box().scrollWidth;
			await expect.poll(() => fade().getPropertyValue('--fade-end')).toBe('0');
			host.remove();
		});

		it('keeps a content that fits in the middle, without a scroll and without a cut', async () => {
			const host = document.createElement('div');
			host.style.width = '320px';
			document.body.append(host);
			await render(Demo, { props: { source, children: narrow }, target: host });
			const el = document.querySelector('[data-testid="narrow"]')!.getBoundingClientRect();
			const b = box().getBoundingClientRect();
			expect(box().hasAttribute('data-scroll')).toBe(false);
			expect(getComputedStyle(box()).overflowX).toBe('visible');
			expect(Math.abs(el.left + el.width / 2 - (b.left + b.width / 2))).toBeLessThan(1);
			host.remove();
		});
	});

	it('keeps the styles of the docs prose out of the stage, and in the source', async () => {
		const parts = createRawSnippet(() => ({
			render: () =>
				'<div data-testid="parts"><h2>Title</h2><ul><li><a href="#x">Link</a></li></ul><table><tbody><tr><td>Cell</td></tr></tbody></table></div>'
		}));
		const prose = document.createElement('article');
		prose.className = 'hd-prose';
		document.body.append(prose);
		await render(Demo, { props: { source, children: parts } }, { baseElement: prose });

		const style = (selector: string) => getComputedStyle(prose.querySelector(selector)!);
		const page = getComputedStyle(document.body);
		expect(style('h2').fontFamily).toBe(page.fontFamily);
		expect(style('h2').marginTop).toBe('0px');
		expect(style('ul').paddingLeft).toBe('0px');
		expect(style('ul').listStyleType).toBe('none');
		expect(style('li').marginTop).toBe('0px');
		expect(style('[data-testid="parts"] a').textDecorationLine).toBe('none');
		expect(style('td').paddingLeft).toBe('0px');
		expect(style('[data-testid="parts"]').fontSize).toBe(page.fontSize);
		expect(style('[data-testid="parts"]').lineHeight).toBe(page.lineHeight);

		// The source is out of the stage: it looks as each other code block of the page.
		await userEvent.click(codeTrigger());
		await expect.poll(() => prose.querySelector('pre.shiki')).toBeTruthy();
		expect(style('pre.shiki').fontSize).toBe('13px');
		prose.remove();
	});
});
