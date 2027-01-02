// Weight and DOM: deterministic, so they are measured once and in parallel.

import { createHash } from 'node:crypto';
import { memory, openPage, settle } from './browser.mjs';
import { clean } from './paths.mjs';

const SIZES = ['gzip', 'brotli', 'own'];

// Elements and listeners that one mounted copy adds to an empty page.
async function countDom(browser, app) {
	const { context, page, cdp, errors, load } = await openPage(browser, app, { run: false });
	try {
		const before = await memory(cdp);
		await load();
		await settle(page, 100);
		if (errors.length) throw new Error(errors[0]);
		const elements = await page.evaluate(() => document.body.getElementsByTagName('*').length - 1);
		const after = await memory(cdp);
		return { 'dom.elements': elements, 'dom.listeners': after.listeners - before.listeners };
	} finally {
		await context.close();
	}
}

// Two builds with the same bytes have the same DOM.
function countOnce(browser, app, doms) {
	const key = createHash('sha256').update(app.js).update(app.css).digest('hex');
	if (!doms.has(key)) doms.set(key, countDom(browser, app));
	return doms.get(key);
}

/**
 * Returns `{ values, errors }` for one demo against one subject. `stubs` caches the stubbed
 * builds: they do not contain the library, so they are the same for every subject.
 */
export async function measureStatic({ pool, browser, subject, name, groups, stubs, doms, reuse }) {
	const known = reuse.find(subject, name);
	if (known && groups.every((group) => group in known.groups)) {
		return { values: Object.assign({}, ...groups.map((group) => known.groups[group])), errors: {} };
	}
	const values = {};
	const errors = {};
	let app;
	try {
		app = await pool.run({ subject, demo: name, mode: 'weight' });
	} catch (error) {
		for (const group of groups) errors[group] = `build: ${clean(error)}`;
		return { values, errors };
	}
	if (groups.includes('weight')) {
		try {
			if (!stubs.has(name)) stubs.set(name, pool.run({ demo: name, mode: 'stub' }));
			const stub = await stubs.get(name);
			for (const size of SIZES) values[`weight.${size}`] = app[size] - stub[size];
		} catch (error) {
			errors.weight = clean(error);
		}
	}
	if (groups.includes('dom')) {
		try {
			Object.assign(values, await countOnce(browser, app, doms));
		} catch (error) {
			errors.dom = clean(error);
		}
	}
	if (!Object.keys(errors).length) {
		const byGroup = Object.fromEntries(
			groups.map((group) => [
				group,
				Object.fromEntries(Object.entries(values).filter(([id]) => id.startsWith(`${group}.`)))
			])
		);
		reuse.keep(subject, name, app.inputs, { groups: { ...known?.groups, ...byGroup } });
	}
	return { values, errors };
}
