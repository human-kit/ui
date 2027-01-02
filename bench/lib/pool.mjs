// Deterministic builds run in parallel, in child processes. Timings never do.

import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const WORKER = fileURLToPath(new URL('./worker.mjs', import.meta.url));

export const defaultJobs = () => Math.max(1, Math.min(4, availableParallelism() - 1));

export function createPool(jobs = defaultJobs()) {
	const queue = [];
	const idle = [];
	const workers = new Set();

	const start = () => {
		const child = fork(WORKER, [], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
		const worker = { child, task: null };
		workers.add(worker);
		child.on('message', (message) => {
			const task = worker.task;
			worker.task = null;
			idle.push(worker);
			if (message.error) task.reject(new Error(message.error));
			else task.resolve(message.result);
			next();
		});
		child.on('exit', (code) => {
			workers.delete(worker);
			const index = idle.indexOf(worker);
			if (index !== -1) idle.splice(index, 1);
			worker.task?.reject(new Error(`a build worker stopped with code ${code}`));
			next();
		});
		return worker;
	};

	const next = () => {
		while (queue.length && (idle.length || workers.size < jobs)) {
			const worker = idle.pop() ?? start();
			worker.task = queue.shift();
			worker.child.send(worker.task.input);
		}
	};

	return {
		run(input) {
			return new Promise((resolve, reject) => {
				queue.push({ input, resolve, reject });
				next();
			});
		},
		close() {
			for (const { child } of workers) child.kill();
		}
	};
}
