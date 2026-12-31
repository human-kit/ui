import { Plugin, type Command } from './state/index.js';
import type { EditorView } from './view/index.js';

const platform = typeof navigator === 'undefined' ? '' : navigator.platform;
const mac = /Mac|iP(hone|[oa]d)/.test(platform);
const windows = /Win/.test(platform);

/** The names of the keys by code, for a key that writes no Latin letter or has no name. */
const NAMES: Record<number, string> = {
	8: 'Backspace',
	9: 'Tab',
	10: 'Enter',
	13: 'Enter',
	27: 'Escape',
	46: 'Delete',
	219: '[',
	221: ']'
};

function nameFromCode(code: number): string | undefined {
	if (code >= 48 && code <= 57) return String.fromCharCode(code);
	if (code >= 65 && code <= 90) return String.fromCharCode(code + 32);
	return NAMES[code];
}

/** Puts the modifiers of a name such as `Mod-Shift-x` in the order that `eventName` uses. */
function normalize(name: string): string {
	const parts = name.split(/-(?!$)/);
	const key = parts.pop() as string;
	const has = (pattern: RegExp) => parts.some((part) => pattern.test(part));
	const mod = has(/^mod$/i);
	return modified(
		key === 'Space' ? ' ' : key,
		has(/^a(lt)?$/i),
		has(/^(c|ctrl|control)$/i) || (mod && !mac),
		has(/^(cmd|meta|m)$/i) || (mod && mac),
		has(/^s(hift)?$/i)
	);
}

function modified(name: string, alt: boolean, ctrl: boolean, meta: boolean, shift: boolean) {
	return `${shift ? 'Shift-' : ''}${meta ? 'Meta-' : ''}${ctrl ? 'Ctrl-' : ''}${alt ? 'Alt-' : ''}${name}`;
}

const eventName = (name: string, event: KeyboardEvent, shift = event.shiftKey) =>
	modified(name, event.altKey, event.ctrlKey, event.metaKey, shift);

/** A plugin that runs a command for each key, by names such as `Mod-b` and `Shift-Enter`. */
export function keymap(bindings: Record<string, Command>): Plugin {
	const map = new Map(Object.entries(bindings).map(([name, run]) => [normalize(name), run]));
	return new Plugin({
		props: {
			handleKeyDown(view: EditorView, event: KeyboardEvent): boolean {
				const run = (name: string) => !!map.get(name)?.(view.state, view.dispatch, view);
				const base = nameFromCode(event.keyCode);
				const name =
					event.key && event.key !== 'Unidentified' ? event.key : (base ?? 'Unidentified');
				if (run(eventName(name, event))) return true;
				if (name.length !== 1 || name === ' ') return false;
				// Shift can be in the character already (`?`), thus the name goes without it too.
				if (event.shiftKey && run(eventName(name, event, false))) return true;
				// A keyboard with other letters (Cyrillic, Greek) and a modifier: the place of the key
				// counts. On Windows, Ctrl+Alt can be AltGr, which writes a character.
				return (
					(event.altKey || event.metaKey || event.ctrlKey) &&
					!(windows && event.ctrlKey && event.altKey) &&
					!!base &&
					base !== name &&
					run(eventName(base, event))
				);
			}
		}
	});
}
