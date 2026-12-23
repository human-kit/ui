/** A sample: the drawer and the slider of the docs with a real finger. Copy it for another component. */
export default {
	// The docs are static pages: wait until the components are alive.
	open: (d) => d.wait(4000),
	scenarios: [
		{ name: 'drawer: open and drag to close', url: '/docs/drawer', async run(d, snap) {
			await d.rect('main [data-drawer-trigger]', { scroll: true });
			await d.tap('main [data-drawer-trigger]'); await d.wait(700);
			await snap('open', await d.eval('!!document.querySelector("[data-drawer-content]")'));
			await d.drag('[data-drawer-content]', [0, 60], { ms: 400, at: [0.5, 0.05] });
			await snap('short drag', await d.eval('!!document.querySelector("[data-drawer-content]")'));
			await d.drag('[data-drawer-content]', [0, 300], { ms: 200, at: [0.5, 0.05] }); await d.wait(700);
			await snap('long drag', await d.eval('!!document.querySelector("[data-drawer-content]")'));
		} },
		{ name: 'slider: drag the thumb', url: '/docs/slider', async run(d, snap) {
			const value = '[...document.querySelectorAll("main [data-slider-root]")][0].innerText + " | " + document.querySelector("main [data-slider-root] input")?.value';
			await d.rect('main [data-slider-thumb]', { scroll: true }); await d.wait(300);
			await snap('before', await d.eval(value));
			await d.drag('main [data-slider-thumb]', [60, 0], { ms: 500 });
			await snap('after', await d.eval(value));
		} }
	]
};
