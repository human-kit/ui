// Checks that each focus ring of the docs paints. `outline-none` sets `--tw-outline-style: none` on
// the element, and `outline-2` reads its style from that variable: a class list with both shows
// nothing on the focus, although the ring is there to read. The state of the ring must say
// `outline-solid` too. The docs test `demo-focus.test.ts` looks at the real page with the keyboard,
// but it cannot reach a panel that is closed.
//
//   node scripts/check-focus-ring.mjs          report, and exit 1 if any ring is cancelled
//   node scripts/check-focus-ring.mjs --fix    add the missing class in place
import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'docs/src';
const fix = process.argv.includes('--fix');

const files = fs
	.readdirSync(ROOT, { recursive: true })
	.filter((file) => /\.(svelte|ts|md)$/.test(file) && !/\.test\.ts$/.test(file))
	.map((file) => path.join(ROOT, file))
	.filter((file) => fs.statSync(file).isFile());

// A width of the outline in a state of the focus: `focus-visible:outline-2`,
// `data-[focus-visible=true]:outline-2`. The first group is the state.
const width = /^((?:[^\s]*:)?[^\s:]*focus[^\s:]*:)outline-(?:\d+|\[[^\]]*\])$/;

let found = 0;
for (const file of files) {
	let source = fs.readFileSync(file, 'utf8');
	const before = source;
	for (let at = source.indexOf('outline-none'); at !== -1;) {
		// The class list is what is between the quotes around `outline-none`. To pair the quotes of
		// the whole file does not work: an apostrophe in a comment is one more.
		let start = at;
		while (start > 0 && !/["'`]/.test(source[start - 1])) start--;
		let end = source.indexOf(source[start - 1], at);
		if (end === -1) break;
		// A long list is some strings joined with `+`: the ring can be in another one of them.
		for (let more; (more = source.slice(0, start - 1).match(/(["'`])([^"'`]*)\1\s*\+\s*$/));) {
			start = more.index + 1;
		}
		for (let more; (more = source.slice(end + 1).match(/^\s*\+\s*(["'`])[^"'`]*\1/));) {
			end += more[0].length;
		}
		let list = source.slice(start, end);
		const classes = list.split(/[\s"'`+]+/);
		for (const name of classes) {
			const state = classes.includes('outline-none') && name.match(width)?.[1];
			if (!state || classes.includes(`${state}outline-solid`)) continue;
			found++;
			const line = source.slice(0, start + list.indexOf(name)).split('\n').length;
			if (!fix) console.error(`${file}:${line} "${name}" needs "${state}outline-solid"`);
			list = list.replace(name, `${state}outline-solid ${name}`);
			classes.push(`${state}outline-solid`);
		}
		source = source.slice(0, start) + list + source.slice(end);
		at = source.indexOf('outline-none', start + list.length);
	}
	if (fix && source !== before) fs.writeFileSync(file, source);
}

if (found && !fix) {
	console.error(`\n${found} focus rings do not paint. Run with --fix to add the class.`);
	process.exit(1);
}
console.log(fix ? `Fixed ${found} focus rings.` : `Checked ${files.length} files.`);
