import { describe, it, expect, vi, afterEach } from 'vitest';
import {
	MentionController,
	defaultMentionToken,
	type MentionControllerOptions,
	type MentionHostAdapter,
	type MentionTrigger
} from './controller.svelte.js';
import type { MentionToken } from './markup.js';

type Item = { id: string; label: string };

/** A host with no DOM: a string and a caret at its end. */
type FakeHost = {
	text: string;
	inserted: Array<{ length: number; token: MentionToken; suffix: string }>;
	adapter: MentionHostAdapter;
};

function createHost(): FakeHost {
	const host: FakeHost = {
		text: '',
		inserted: [] as Array<{ length: number; token: MentionToken; suffix: string }>,
		adapter: {
			element: null,
			getTextBeforeCaret: () => host.text,
			getCaretRect: (back: number) => new DOMRect(host.text.length - back, 0, 0, 10),
			insertToken(request: { length: number; token: MentionToken; suffix: string }) {
				host.inserted.push(request);
				host.text =
					host.text.slice(0, host.text.length - request.length) +
					request.token.trigger +
					request.token.label +
					request.suffix;
			}
		}
	};
	return host;
}

function createController(
	triggers: MentionTrigger<Item>[],
	overrides: Partial<MentionControllerOptions<Item>> = {}
) {
	const options: MentionControllerOptions<Item> = {
		instanceId: 'test',
		triggers,
		debounce: 100,
		insertSpace: true,
		loop: true,
		autoHighlight: true,
		anchor: 'trigger',
		disabled: false,
		...overrides
	};
	const controller = new MentionController<Item>(() => options);
	const host = createHost();
	controller.connect(host.adapter);
	function type(text: string) {
		host.text += text;
		controller.update();
	}
	return { controller, host, type, options };
}

function key(name: string) {
	return new KeyboardEvent('keydown', { key: name, cancelable: true });
}

const people: Item[] = [
	{ id: '1', label: 'Ana' },
	{ id: '2', label: 'Bruno' },
	{ id: '3', label: 'Carla' }
];

afterEach(() => {
	vi.useRealTimers();
});

describe('MentionController', () => {
	it('filters an array source on each query, with no wait', () => {
		const { controller, type } = createController([{ char: '@', items: people }]);
		type('hi @');
		expect(controller.open).toBe(true);
		expect(controller.status).toBe('ready');
		expect(controller.keys).toEqual(['1', '2', '3']);
		type('r');
		expect(controller.items.map((item) => item.label)).toEqual(['Bruno', 'Carla']);
		expect(controller.activeKey).toBe('2');
	});

	it('waits for the debounce, and sends only the last query', async () => {
		vi.useFakeTimers();
		const source = vi.fn(async (query: string) =>
			people.filter((person) => person.label.toLowerCase().startsWith(query))
		);
		const { controller, type } = createController([{ char: '@', items: source }]);
		type('@');
		type('a');
		expect(controller.status).toBe('loading');
		expect(source).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(100);
		expect(source).toHaveBeenCalledTimes(1);
		expect(source.mock.calls[0][0]).toBe('a');
		expect(controller.status).toBe('ready');
		expect(controller.keys).toEqual(['1']);
	});

	it('takes the debounce of the trigger over the debounce of the root', async () => {
		vi.useFakeTimers();
		const source = vi.fn(() => people);
		const { type } = createController([{ char: '@', items: source, debounce: 10 }]);
		type('@');
		await vi.advanceTimersByTimeAsync(10);
		expect(source).toHaveBeenCalledTimes(1);
	});

	it('ignores a stale answer and aborts its signal', async () => {
		const pending: Array<{
			query: string;
			signal: AbortSignal;
			resolve: (items: Item[]) => void;
		}> = [];
		const source = (query: string, { signal }: { signal: AbortSignal }) =>
			new Promise<Item[]>((resolve) => pending.push({ query, signal, resolve }));
		const { controller, type } = createController([{ char: '@', items: source }], {
			debounce: 0
		});
		type('@a');
		type('n');
		expect(pending.map((request) => request.query)).toEqual(['a', 'an']);
		expect(pending[0].signal.aborted).toBe(true);

		pending[1].resolve([people[0]]);
		await Promise.resolve();
		expect(controller.keys).toEqual(['1']);
		pending[0].resolve(people);
		await Promise.resolve();
		expect(controller.keys).toEqual(['1']);
	});

	it('ignores an answer that comes after the mention closed', async () => {
		let resolve: (items: Item[]) => void = () => {};
		const { controller, type } = createController(
			[{ char: '@', items: () => new Promise<Item[]>((done) => (resolve = done)) }],
			{ debounce: 0 }
		);
		type('@a');
		type(' ');
		expect(controller.open).toBe(false);
		resolve(people);
		await Promise.resolve();
		expect(controller.items).toEqual([]);
		expect(controller.status).toBe('idle');
	});

	it('keeps each trigger with its own source', () => {
		const topics = [{ id: 't', label: 'design' }];
		const { controller, type } = createController([
			{ char: '@', items: people },
			{ char: '#', items: topics }
		]);
		type('#');
		expect(controller.keys).toEqual(['t']);
		type(' @');
		expect(controller.keys).toEqual(['1', '2', '3']);
	});

	it('moves the active option and loops, and stops at the ends without loop', () => {
		const looping = createController([{ char: '@', items: people }]);
		looping.type('@');
		expect(looping.controller.handleKeydown(key('ArrowUp'))).toBe(true);
		expect(looping.controller.activeKey).toBe('3');
		looping.controller.handleKeydown(key('ArrowDown'));
		expect(looping.controller.activeKey).toBe('1');

		const stopping = createController([{ char: '@', items: people }], { loop: false });
		stopping.type('@');
		stopping.controller.handleKeydown(key('ArrowUp'));
		expect(stopping.controller.activeKey).toBe('1');
	});

	it('does not use a key while closed, with a modifier, or with no option', () => {
		const { controller, type } = createController([{ char: '@', items: people }]);
		expect(controller.handleKeydown(key('ArrowDown'))).toBe(false);
		type('@');
		expect(
			controller.handleKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown', ctrlKey: true }))
		).toBe(false);
		type('zzz');
		expect(controller.handleKeydown(key('ArrowDown'))).toBe(false);
		expect(controller.handleKeydown(key('Enter'))).toBe(false);
		// Escape still closes.
		expect(controller.handleKeydown(key('Escape'))).toBe(true);
		expect(controller.open).toBe(false);
	});

	it('does not make an option active without autoHighlight, and Enter then does nothing', () => {
		const { controller, type } = createController([{ char: '@', items: people }], {
			autoHighlight: false
		});
		type('@');
		expect(controller.activeKey).toBeNull();
		expect(controller.handleKeydown(key('Enter'))).toBe(false);
		controller.handleKeydown(key('ArrowDown'));
		expect(controller.activeKey).toBe('1');
	});

	it('inserts the token, calls onSelect, and closes', () => {
		const onSelect = vi.fn();
		const { controller, host, type } = createController([{ char: '@', items: people }], {
			onSelect
		});
		type('hi @br');
		expect(controller.handleKeydown(key('Enter'))).toBe(true);
		expect(host.inserted).toEqual([
			{ length: 3, token: { trigger: '@', id: '2', label: 'Bruno' }, suffix: ' ' }
		]);
		expect(onSelect).toHaveBeenCalledWith({
			token: { trigger: '@', id: '2', label: 'Bruno' },
			item: people[1],
			trigger: '@',
			query: 'br'
		});
		expect(controller.open).toBe(false);
	});

	it('uses getToken of the trigger', () => {
		const { host, controller, type } = createController([
			{
				char: '#',
				items: people,
				getToken: (item, trigger) => ({ trigger, id: `tag:${item.id}`, label: item.label, data: 1 })
			}
		]);
		type('#');
		controller.select('tag:1');
		expect(host.inserted[0].token).toEqual({ trigger: '#', id: 'tag:1', label: 'Ana', data: 1 });
	});

	it('does not select a disabled option', () => {
		const { controller, type } = createController([{ char: '@', items: people }]);
		type('@');
		controller.setDisabled('1', true);
		expect(controller.activeKey).toBe('2');
		expect(controller.select('1')).toBe(false);
		controller.handleKeydown(key('ArrowDown'));
		expect(controller.activeKey).toBe('3');
	});

	it('keeps a mention closed after Escape, until its trigger goes away', () => {
		const { controller, host, type } = createController([{ char: '@', items: people }]);
		type('@a');
		controller.handleKeydown(key('Escape'));
		expect(controller.open).toBe(false);
		type('n');
		expect(controller.open).toBe(false);
		host.text = '';
		controller.update();
		type('@');
		expect(controller.open).toBe(true);
	});

	it('reads nothing during a composition', () => {
		const { controller, host } = createController([{ char: '@', items: people }]);
		controller.compositionStart();
		host.text = '@';
		controller.update();
		expect(controller.open).toBe(false);
		expect(
			controller.handleKeydown(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true }))
		).toBe(false);
		controller.compositionEnd();
		expect(controller.open).toBe(true);
	});

	it('reports the open state and the query once per change', () => {
		const onOpenChange = vi.fn();
		const onQueryChange = vi.fn();
		const { controller, type } = createController([{ char: '@', items: people }], {
			onOpenChange,
			onQueryChange
		});
		type('@');
		controller.update();
		type('a');
		type(' ');
		expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
		expect(onQueryChange.mock.calls).toEqual([
			[{ trigger: '@', query: '' }],
			[{ trigger: '@', query: 'a' }],
			[null]
		]);
	});

	it('anchors at the trigger, or at the caret', () => {
		const atTrigger = createController([{ char: '@', items: people }]);
		atTrigger.type('ab @cd');
		expect(atTrigger.controller.anchorRect()?.x).toBe(3);
		const atCaret = createController([{ char: '@', items: people }], { anchor: 'caret' });
		atCaret.type('ab @cd');
		expect(atCaret.controller.anchorRect()?.x).toBe(6);
	});

	it('closes and stays closed while disabled', () => {
		const { controller, type, options } = createController([{ char: '@', items: people }]);
		type('@');
		options.disabled = true;
		controller.update();
		expect(controller.open).toBe(false);
	});

	it('closes when the host disconnects', () => {
		const controller = new MentionController<Item>(() => ({
			instanceId: 'x',
			triggers: [{ char: '@', items: people }],
			debounce: 0,
			insertSpace: true,
			loop: true,
			autoHighlight: true,
			anchor: 'trigger',
			disabled: false
		}));
		const host = createHost();
		const disconnect = controller.connect(host.adapter);
		host.text = '@';
		controller.update();
		expect(controller.open).toBe(true);
		disconnect();
		expect(controller.open).toBe(false);
		expect(controller.adapter).toBeNull();
	});
});

describe('defaultMentionToken', () => {
	it('reads the id and the label of an item', () => {
		expect(defaultMentionToken({ id: 4, name: 'Dan' }, '@')).toEqual({
			trigger: '@',
			id: 4,
			label: 'Dan'
		});
		expect(defaultMentionToken({ value: 'v', label: 'L' }, '#')).toEqual({
			trigger: '#',
			id: 'v',
			label: 'L'
		});
		expect(defaultMentionToken('plain', '/')).toEqual({
			trigger: '/',
			id: 'plain',
			label: 'plain'
		});
	});
});
