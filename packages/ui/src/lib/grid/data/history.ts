/** A change that can go back and forward. */
export type Patch = { undo(): void; redo(): void };

export type History = {
	/** Records a change that is already done. */
	push(patch: Patch): void;
	/** Does a change and records it. */
	run(patch: Patch): void;
	/** Records all changes of `changes` as one step. */
	group<T>(changes: () => T): T;
	/** `false` when there is no step to undo. */
	undo(): boolean;
	redo(): boolean;
	clear(): void;
	/**
	 * Puts the step of a patch where its result belongs: in the changes to undo, in the changes to redo, or
	 * out of the history. Use it when a save of the change fails.
	 */
	move(patch: Patch, to: 'done' | 'undone' | 'none'): void;
	readonly canUndo: boolean;
	readonly canRedo: boolean;
};

export type HistoryOptions = {
	/** The largest number of steps to keep. The default is 100. */
	limit?: number;
	onChange?: () => void;
};

/** A patch that sets one field of an object. The type of the value comes from the field. */
export function setPatch<T extends object, K extends keyof T>(
	target: T,
	field: K,
	value: NoInfer<T[K]>
): Patch {
	let before = target[field];
	return {
		redo() {
			before = target[field];
			target[field] = value;
		},
		undo() {
			target[field] = before;
		}
	};
}

export function createHistory({ limit = 100, onChange }: HistoryOptions = {}): History {
	let done: Patch[][] = [];
	let undone: Patch[][] = [];
	let open: Patch[] | undefined;
	// A change that comes from an undo or a redo is not a new step.
	let applying = false;
	// The position of each step in time.
	const times = new WeakMap<Patch[], number>();
	let time = 0;

	const record = (step: Patch[]) => {
		times.set(step, ++time);
		done.push(step);
		if (done.length > limit) done.shift();
		undone = [];
		onChange?.();
	};
	const push = (patch: Patch) => {
		if (applying) return;
		if (open) open.push(patch);
		else record([patch]);
	};
	const apply = (from: Patch[][], to: Patch[][], direction: 'undo' | 'redo') => {
		const step = !open && !applying ? from.pop() : undefined;
		if (!step) return false;
		applying = true;
		try {
			if (direction === 'redo') for (const patch of step) patch.redo();
			else for (let i = step.length - 1; i >= 0; i--) step[i].undo();
		} finally {
			applying = false;
		}
		to.push(step);
		onChange?.();
		return true;
	};

	return {
		push,
		run(patch) {
			if (applying) return;
			patch.redo();
			push(patch);
		},
		group(changes) {
			if (open) return changes();
			const step: Patch[] = (open = []);
			try {
				return changes();
			} finally {
				// The changes that ran stay in the history when a later one fails.
				open = undefined;
				if (step.length) record(step);
			}
		},
		undo: () => apply(done, undone, 'undo'),
		redo: () => apply(undone, done, 'redo'),
		move(patch, to) {
			const of = (step: Patch[]) => step.includes(patch);
			const step = done.find(of) ?? undone.find(of);
			if (!step) return;
			done = done.filter((s) => s !== step);
			undone = undone.filter((s) => s !== step);
			const list = to === 'done' ? done : to === 'undone' ? undone : undefined;
			if (list) {
				// `done` goes from old to new, and `undone` from new to old.
				const sign = list === done ? 1 : -1;
				const at = list.findIndex((s) => (times.get(s)! - times.get(step)!) * sign > 0);
				list.splice(at < 0 ? list.length : at, 0, step);
			}
			onChange?.();
		},
		clear() {
			done = [];
			undone = [];
			onChange?.();
		},
		get canUndo() {
			return done.length > 0;
		},
		get canRedo() {
			return undone.length > 0;
		}
	};
}
