import type { BrowserCommand } from 'vitest/node';

/** Renders a demo as the server does, in the `Page` component that the browser hydrates later. */
export const renderDemoOnServer: BrowserCommand<[page: string, demo: string]> = async (
	{ project },
	page,
	demo
) => {
	const { vite } = project;
	const [{ default: Page }, { default: Demo }, { render }] = [
		await vite.ssrLoadModule(page),
		await vite.ssrLoadModule(demo),
		await vite.ssrLoadModule('svelte/server')
	];
	const { head, body } = render(Page, { props: { Demo } });
	return { head, body };
};
