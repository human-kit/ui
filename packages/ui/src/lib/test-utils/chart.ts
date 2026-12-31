import { flushSync, hydrate, mount, unmount, type Component } from 'svelte';
import { commands } from 'vitest/browser';

/** The elements of the points of the charts on the page, in the order of the document. */
export const points = (root: ParentNode = document) => [
	...root.querySelectorAll<SVGPathElement>('[data-point]')
];

/** The accessible names of the points. */
export const names = (root?: ParentNode) =>
	points(root).map((element) => element.getAttribute('aria-label'));

/** The `d` attributes of the points. */
export const shapes = (root?: ParentNode) =>
	points(root).map((element) => element.getAttribute('d') ?? '');

/** The texts of the elements that match the selector. */
export const texts = (selector: string, root: ParentNode = document) =>
	[...root.querySelectorAll(selector)].map((element) =>
		(element.textContent ?? '').replace(/\s+/g, ' ').trim()
	);

/** The name of the point that has the focus, or `null`. */
export const focusedName = () => document.activeElement?.getAttribute('aria-label') ?? null;

/** The rows of the data table as text: the header first, then each row of the body. */
export const table = (root: ParentNode = document) =>
	[...root.querySelectorAll('[data-data-table] :is(thead, tbody) tr')].map((row) =>
		[...row.children].map((cell) => (cell.textContent ?? '').trim())
	);

/** All of the numbers in the text, for a check that a shape has no `NaN` and no `Infinity`. */
export const numbers = (d: string) => (d.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? []).map(Number);

/** The markup of the SVG elements has only finite numbers. */
export function broken(root: ParentNode = document): string[] {
	return [...root.querySelectorAll('svg, svg *')].flatMap((element) =>
		[...element.attributes]
			.filter(
				({ name, value }) =>
					!['aria-label', 'id', 'class'].includes(name) &&
					/NaN|Infinity|undefined|null|\[object/.test(value)
			)
			.map(({ name, value }) => `${element.tagName} ${name}="${value.slice(0, 80)}"`)
	);
}

/** A series of numbers from 0 to 1 that is the same in each run. */
export function random(seed = 1): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** The markup in an element without comments, with the attributes in the order of their names. */
function plain(element: Element): string {
	return [...element.childNodes]
		.map((node) => {
			if (node instanceof Text) return node.data.replace(/\s+/g, ' ');
			if (!(node instanceof Element)) return '';
			const attributes = [...node.attributes]
				// The browser writes the spaces of a style again, thus its text differs from the server.
				// An empty one, which stays after the styles of a server drawing go, is no difference.
				.filter(({ name }) => name !== 'style' || (node as HTMLElement).style.cssText)
				.map(({ name, value }) =>
					name === 'style'
						? ` style="${(node as HTMLElement).style.cssText}"`
						: ` ${name}="${value}"`
				)
				.sort()
				.join('');
			return `<${node.localName}${attributes}>${plain(node)}</${node.localName}>`;
		})
		.join('');
}

/**
 * Hydrates the server markup of a fixture. It gives the warnings of the hydration, whether the
 * points are the elements from the server, and the first difference between the markup after the
 * hydration and the markup after a mount in the browser.
 */
export async function hydration(
	file: string,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a fixture has its own props.
	component: Component<any>,
	props: Record<string, unknown> = {}
) {
	const settle = async () => {
		for (let i = 0; i < 3; i++) {
			flushSync();
			await new Promise((resolve) => requestAnimationFrame(resolve));
		}
	};
	const target = document.createElement('div');
	const other = document.createElement('div');
	// A pointer that an earlier test left on the page can be over the chart, and it opens the tooltip
	// of one of the two. An inert box gets no events of the pointer.
	target.inert = other.inert = true;
	target.innerHTML = await commands.renderOnServer(file, props);
	const server = plain(target);
	document.body.append(target);
	const before = points(target);
	const warnings: string[] = [];
	const { warn, error } = console;
	console.warn = console.error = (...args: unknown[]) => void warnings.push(args.join(' '));
	const apps: ReturnType<typeof mount>[] = [];
	try {
		apps.push(hydrate(component, { target, props }));
		await settle();
		const kept = points(target).every((element, i) => element === before[i]);
		const hydrated = plain(target);
		document.body.append(other);
		target.remove();
		apps.push(mount(component, { target: other, props }));
		await settle();
		const mounted = plain(other);
		let at = 0;
		while (at < hydrated.length && hydrated[at] === mounted[at]) at++;
		const difference =
			hydrated === mounted
				? ''
				: `${hydrated.slice(Math.max(0, at - 80), at + 80)}\n!=\n${mounted.slice(Math.max(0, at - 80), at + 80)}`;
		return { warnings, kept, server, difference, count: before.length };
	} finally {
		Object.assign(console, { warn, error });
		for (const app of apps) await unmount(app);
		target.remove();
		other.remove();
	}
}
