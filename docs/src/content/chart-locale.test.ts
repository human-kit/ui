import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import layout from '../routes/docs/+layout.svelte?raw';
import Page from './demo-hydration-page-test.svelte';

/**
 * The server writes a chart in one locale, and the browser of a reader has another one. A text
 * that follows the browser changes at hydration, and the plot moves to make room for it. Thus a
 * chart demo takes its locale from the `LocaleProvider` of the docs, and what it formats itself,
 * as `toLocaleString` or a transform, has a `locale` of its own.
 */
const demos = import.meta.glob<{ default: Component }>('./chart*/demos/*.svelte');

/** The locale of a formatter without one. Returns a function that puts the real one back. */
function setBrowserLocale(locale: string) {
	const restore: (() => void)[] = [];
	const replace = <T extends object, K extends keyof T>(owner: T, name: K, value: unknown) => {
		const real = owner[name];
		owner[name] = value as T[K];
		restore.push(() => (owner[name] = real));
	};
	for (const name of ['NumberFormat', 'DateTimeFormat', 'PluralRules'] as const) {
		replace(
			Intl,
			name,
			new Proxy(Intl[name] as unknown as new (...args: unknown[]) => object, {
				construct: (real, [locales, options]) =>
					Reflect.construct(real, [locales ?? locale, options]),
				apply: (real, self, [locales, options]) =>
					Reflect.apply(real as never, self, [locales ?? locale, options])
			})
		);
	}
	for (const [type, names] of [
		[Number.prototype, ['toLocaleString']],
		[Date.prototype, ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString']]
	] as const) {
		for (const name of names) {
			const real = (type as unknown as Record<string, (...args: unknown[]) => string>)[name];
			replace(
				type as unknown as Record<string, unknown>,
				name,
				function (this: unknown, locales?: unknown, options?: unknown) {
					return real.call(this, locales ?? locale, options);
				}
			);
		}
	}
	return () => restore.forEach((put) => put());
}

let restore = () => {};
let target: HTMLElement | undefined;
let app: ReturnType<typeof mount> | undefined;

async function clear() {
	if (app) await unmount(app);
	target?.remove();
	restore();
	app = target = undefined;
	restore = () => {};
}
afterEach(clear);

/** The texts and the names of a demo, also those of the tooltip of the first point of a chart. */
async function texts(path: string, locale: string) {
	restore = setBrowserLocale(locale);
	const { default: Demo } = await demos[path]();
	target = document.createElement('div');
	target.style.width = '320px';
	document.body.append(target);
	app = mount(Page, { target, props: { Demo } });
	flushSync();
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	for (let i = 0; i < 3; i++) await frame();
	target.querySelector<SVGElement>('[data-point][tabindex="0"]')?.focus();
	flushSync();
	for (let i = 0; i < 2; i++) await frame();

	const out: string[] = [];
	const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const text = node.textContent!.trim();
		if (text && !node.parentElement!.closest('style, script')) out.push(text);
	}
	for (const element of target.querySelectorAll('[aria-label]'))
		out.push(element.getAttribute('aria-label')!);
	await clear();
	return out;
}

describe('a chart demo has the same texts for each reader', () => {
	it('has the locale of the layout of the docs', () => {
		expect(layout).toContain('<LocaleProvider locale="en-US">');
	});

	it.each(Object.keys(demos))('%s', async (path) => {
		// Spanish first: the library keeps the first locale that it reads for the whole page.
		const spanish = await texts(path, 'es-AR');
		expect(spanish.length).toBeGreaterThan(0);
		expect(spanish).toEqual(await texts(path, 'en-US'));
	});
});
