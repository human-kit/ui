import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Serves the page on 127.0.0.1, sends it commands and keeps the last state that it sent. */
export async function startHost(site, port = 4700) {
	let state = null;
	let changed = Date.now();
	let command = null;
	let id = Date.now();
	let run = '';
	const waiting = new Set();
	const server = createServer((request, response) => {
		const url = new URL(request.url, 'http://127.0.0.1');
		response.setHeader('cache-control', 'no-store');
		// A page of an earlier run can still be open in another tab: it gets no command.
		const old = url.searchParams.get('run') !== run;
		if (url.pathname === '/state') {
			const parts = [];
			request.on('data', (part) => parts.push(part));
			request.on('end', () => {
				if (!old) state = JSON.parse(Buffer.concat(parts).toString('utf8'));
				if (!old) changed = Date.now();
				response.end('{}');
			});
		} else if (url.pathname === '/cmd') {
			const answer = () => {
				waiting.delete(answer);
				clearTimeout(timer);
				const fresh = !old && command && command.id > Number(url.searchParams.get('done'));
				response.setHeader('content-type', 'application/json');
				response.end(JSON.stringify(fresh ? command : {}));
			};
			const timer = setTimeout(answer, 10000);
			if (!old && command && command.id > Number(url.searchParams.get('done'))) answer();
			else waiting.add(answer);
		} else {
			const file = join(site, normalize(url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname));
			try {
				const body = readFileSync(file);
				response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
				response.end(body);
			} catch {
				response.statusCode = 404;
				response.end();
			}
		}
	});
	await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
	return {
		port,
		get state() {
			return state;
		},
		forget(next) {
			run = next;
			state = null;
			command = null;
		},
		async until(test, timeout = 15000, what = 'state') {
			const end = Date.now() + timeout;
			while (Date.now() < end) {
				if (state && test(state)) return state;
				await wait(50);
			}
			throw new Error(`timeout: ${what}`);
		},
		/** The state after `quiet` ms with no change. */
		async settle(quiet = 500, timeout = 8000) {
			const end = Date.now() + timeout;
			const start = Date.now();
			while (Date.now() < end) {
				if (Date.now() - Math.max(changed, start) >= quiet) break;
				await wait(40);
			}
			return state;
		},
		async command(type, args = {}) {
			command = { id: ++id, type, args };
			for (const answer of [...waiting]) answer();
			await this.until((s) => s.done === id, 15000, type);
			return state.reply;
		},
		close: () => server.close()
	};
}
