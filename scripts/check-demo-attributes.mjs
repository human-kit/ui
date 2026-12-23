// Checks that each `data-*` attribute that a demo styles is one that its components set. A class
// such as `group-data-[state=checked]:translate-x-4` around a `Switch` never applies, because the
// switch sets `data-checked`: the demo looks right at rest, and then its thumb does not move.
//
// The attributes and their values come from the `api.json` files: the one of the component, and the
// ones of the components that it is made of (the trigger of a popover is a `Button`). An attribute
// that is only in the source of the component counts too. A demo can also style an attribute that it
// writes itself.
//
// It also checks that the demos use our own controls, and not the ones of the browser.
//
//   node scripts/check-demo-attributes.mjs
import fs from 'node:fs';
import path from 'node:path';

const CONTENT = 'docs/src/content';
const LIBRARY = 'packages/ui/src/lib';

const key = (name) => name.replaceAll('-', '').toLowerCase();
const read = (file) => fs.readFileSync(file, 'utf8');

const pages = fs
	.readdirSync(CONTENT)
	.filter((page) => fs.existsSync(`${CONTENT}/${page}/api.json`));
/** What the API reference says about the attributes of each component. */
const reference = new Map(
	pages.map((page) => [
		key(page),
		JSON.parse(read(`${CONTENT}/${page}/api.json`)).parts.flatMap(
			(part) => part.dataAttributes ?? []
		)
	])
);

/** For each component, its attributes and the ones of the components that it is made of. */
const api = new Map(reference);
for (const folder of fs.readdirSync(LIBRARY)) {
	const own = reference.get(key(folder));
	if (!own) continue;
	const all = [...own];
	const sources = fs
		.readdirSync(path.join(LIBRARY, folder), { recursive: true })
		.filter((file) => /\.(svelte|ts)$/.test(file) && !/test/.test(file))
		.map((file) => read(path.join(LIBRARY, folder, file)));
	const parts = new Set();
	for (const source of sources) {
		for (const [, part] of source.matchAll(/from '(?:\.\.\/)+([a-z-]+)\//g)) parts.add(key(part));
		for (const [name] of source.matchAll(/data-[a-z][a-z-]*[a-z]/g))
			all.push({ name, description: '' });
	}
	for (const part of parts) all.push(...(reference.get(part) ?? []));
	api.set(key(folder), all);
}

/** The attributes that the browser, the demo box or the page around it sets. */
const FROM_THE_PAGE = new Set(['data-demo']);

/** The control of the browser that a demo uses, and our component for it. */
const NATIVE = {
	button: 'Button',
	input: 'Input, SearchField, NumberField, Checkbox, Slider or FileUpload',
	progress: 'Progress',
	select: 'Select',
	textarea: 'TextArea'
};
/** The demos that can have one. Our own control replaces these two in open pull requests. */
const NATIVE_ALLOWED = new Set(['calendar/demos/locale.svelte', 'chart-scales/demos/band.svelte']);

const errors = [];
const nativeControls = [];
for (const page of pages) {
	const folder = path.join(CONTENT, page, 'demos');
	if (!fs.existsSync(folder)) continue;
	for (const name of fs.readdirSync(folder).filter((file) => file.endsWith('.svelte'))) {
		const file = path.join(folder, name);
		const source = read(file).replaceAll('\r', '');

		if (!NATIVE_ALLOWED.has(`${page}/demos/${name}`)) {
			for (const { index, 1: tag } of source.matchAll(/<([a-z]+)(?=[\s>/])/g)) {
				if (!Object.hasOwn(NATIVE, tag)) continue;
				const line = source.slice(0, index).split('\n').length;
				nativeControls.push(`${file}:${line} <${tag}>: use ${NATIVE[tag]}`);
			}
		}

		const known = new Map();
		for (const [, component] of source.matchAll(/<([A-Z]\w*)/g)) {
			for (const { name, description } of api.get(key(component)) ?? []) {
				known.set(name, `${known.get(name) ?? ''} ${description}`);
			}
		}
		// What the demo writes: `data-kind="note"`, `data-kind={kind}`, `'data-kind': kind`, `{...}`.
		for (const [, own] of source.matchAll(/(?<![\w[-])(data-[\w-]+)(?=['"]?\s*[=:]\s*["'{\w])/g)) {
			if (!new RegExp(`${own}:[\\w[-]`).test(source)) known.set(own, '*');
		}
		// Also with no value: `<Button.Root data-remove onclick={…}>`.
		for (const [, own] of source.matchAll(/\s(data-[\w-]+)(?==["{]|\s|\/?>)/g)) known.set(own, '*');

		const used = [
			// Tailwind: `data-pressed:`, `group-data-[state=open]:`, `not-data-current:`.
			...source.matchAll(/data-\[([\w-]+)(?:[~|^$*]?=['"]?([^\]'"]*)['"]?)?\](?:\/\w+)?:/g),
			...source.matchAll(/(?<![\w[])(?:[\w-]+-)?data-([a-z][\w-]*)(?:\/\w+)?:(?=[\w[!-])/g),
			// CSS, and a selector in a class: `[data-state='open']`, `[&_[data-current]]`.
			...source.matchAll(/\[data-([\w-]+)(?:[~|^$*]?=['"]?([^\]'"]*)['"]?)?\]/g)
		];
		for (const { index, 1: attribute, 2: value } of used) {
			const full = `data-${attribute}`;
			if (FROM_THE_PAGE.has(full)) continue;
			const text = known.get(full);
			let problem;
			if (text === undefined) problem = 'no component of the demo sets it';
			else if (value && value !== 'true' && !/^\{|\$/.test(value) && !text.includes('*')) {
				const values = [...text.matchAll(/[`"']([\w-]+)[`"']/g)].map((match) => match[1]);
				if (values.length && !values.includes(value))
					problem = `the values are ${[...new Set(values)].join(', ')}`;
			}
			if (!problem) continue;
			const line = source.slice(0, index).split('\n').length;
			errors.push(`${file}:${line} ${full}${value ? `=${value}` : ''}: ${problem}`);
		}
	}
}

if (errors.length) {
	console.error([...new Set(errors)].join('\n'));
	console.error(`\n${errors.length} styles of the demos read an attribute that is never there.`);
}
if (nativeControls.length) {
	console.error(nativeControls.join('\n'));
	console.error(`\n${nativeControls.length} controls of the browser in the demos.`);
}
if (errors.length || nativeControls.length) process.exit(1);
console.log(
	'Each data attribute that a demo styles is one that its components set, and each control is ours.'
);
