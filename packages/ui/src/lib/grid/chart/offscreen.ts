/** Draws a chart out of the view to make an image of it. */
import { flushSync, mount, unmount } from 'svelte';
import { chartPng, chartSvg, type ChartPngOptions } from '../../chart/export/index.js';
import ChartView from './chart-view.svelte';
import type { ChartController } from './controller.svelte.js';

const WIDTH = 720;
const HEIGHT = 420;

const frame = () => new Promise((done) => requestAnimationFrame(done));

async function draw<T>(
	controller: ChartController,
	make: (figure: Element) => T | Promise<T>
): Promise<T> {
	const { table } = controller.read();
	if (table.empty) throw new Error(`[Grid]: ${controller.words.empty}`);
	const root = controller.host.root;
	const holder = root.ownerDocument.createElement('div');
	holder.inert = true;
	holder.setAttribute('aria-hidden', 'true');
	// In the page, so that the style sheets of the application apply.
	holder.style.cssText = `position:fixed;left:-10000px;top:0;width:${WIDTH}px`;
	holder.dir = controller.host.geometry.rtl ? 'rtl' : 'ltr';
	(root.parentElement ?? root.ownerDocument.body).append(holder);
	const view = mount(ChartView, {
		target: holder,
		props: {
			table,
			model: controller.model,
			words: controller.words,
			locale: controller.locale,
			width: WIDTH,
			height: HEIGHT,
			picked: controller.picked
		},
		context: controller.options.context as Map<unknown, unknown> | undefined
	});
	try {
		flushSync();
		// The axes measure their labels after the first frame.
		await frame();
		await frame();
		flushSync();
		return await make(holder.querySelector('[data-chart]')!);
	} finally {
		void unmount(view);
		holder.remove();
	}
}

export const svg = (controller: ChartController, options?: ChartPngOptions) =>
	draw(controller, (figure) => chartSvg(figure, options));
export const png = (controller: ChartController, options?: ChartPngOptions) =>
	draw(controller, (figure) => chartPng(figure, options));
