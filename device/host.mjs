import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const PROBE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'probe.js'), 'utf8');
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Serves a static site on 127.0.0.1 and adds the probe to each page. The probe sends the state of
 * the page here and gets commands, so no debugger of the browser is necessary.
 */
export async function startHost(site, port = 4700) {
	let state = null;
	let changed = Date.now();
	let command = null;
	let id = Date.now();
	let run = '';
	const waiting = new Set();
	const find = (path) => {
		const file = join(site, normalize(decodeURIComponent(path)));
		return [file, `${file}.html`, join(file, 'index.html')].find((f) => existsSync(f) && statSync(f).isFile());
	};
	const server = createServer((request, response) => {
		const url = new URL(request.url, 'http://127.0.0.1');
		// A page of an earlier run can still be open in another tab: it gets no command.
		const current = url.searchParams.get('run') === run;
		response.setHeader('cache-control', 'no-store');
		if (url.pathname === '/__device/state') {
			const parts = [];
			request.on('data', (part) => parts.push(part));
			request.on('end', () => {
				if (current) {
					state = JSON.parse(Buffer.concat(parts).toString('utf8'));
					changed = Date.now();
				}
				response.end('{}');
			});
		} else if (url.pathname === '/__device/command') {
			const next = () => current && command && command.id > Number(url.searchParams.get('done'));
			const answer = () => {
				waiting.delete(answer);
				clearTimeout(timer);
				response.setHeader('content-type', 'application/json');
				response.end(JSON.stringify(next() ? command : {}));
			};
			const timer = setTimeout(answer, 10000);
			if (next()) answer();
			else waiting.add(answer);
		} else {
			const file = find(url.pathname);
			if (!file) {
				response.statusCode = 404;
				return void response.end();
			}
			response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
			let body = readFileSync(file);
			if (file.endsWith('.html')) body = body.toString('utf8').replace('<head>', () => `<head><script>window.__deviceRun=${JSON.stringify(run)};${PROBE}</script>`);
			response.end(body);
		}
	});
	await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
	return {
		port,
		get state() {
			return state;
		},
		/** Starts a new run: only a page that loads after this call can talk to the host. */
		start(name) {
			run = `${name}-${Date.now()}`;
			state = null;
			command = null;
		},
		async until(test, timeout = 15000, what = 'state') {
			const end = Date.now() + timeout;
			while (Date.now() < end) {
				if (state && test(state)) return state;
				await wait(40);
			}
			throw new Error(`timeout: ${what}`);
		},
		/** The state after `quiet` ms with no change. */
		async settle(quiet = 500, timeout = 8000) {
			const start = Date.now();
			while (Date.now() < start + timeout && Date.now() - Math.max(changed, start) < quiet) await wait(40);
			return state;
		},
		/** Runs a command of the probe or of the page, and gives its result. */
		async command(type, args = {}) {
			command = { id: ++id, type, args };
			for (const answer of [...waiting]) answer();
			await this.until((s) => s.done === id, 20000, `command ${type}`);
			if (state.reply?.error) throw new Error(`${type}: ${state.reply.error}`);
			return state.reply;
		}
	};
}
