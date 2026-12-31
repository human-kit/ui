import { isApplePlatform } from '../internal/environment.js';

type Chord = {
	mod: boolean;
	ctrl: boolean;
	meta: boolean;
	alt: boolean;
	shift: boolean;
	key: string;
};

const MODIFIERS: Record<string, keyof Omit<Chord, 'key'>> = {
	mod: 'mod',
	ctrl: 'ctrl',
	control: 'ctrl',
	meta: 'meta',
	cmd: 'meta',
	command: 'meta',
	alt: 'alt',
	option: 'alt',
	shift: 'shift'
};

const NAMES: Record<string, string> = { esc: 'escape', space: ' ', plus: '+', return: 'enter' };

/** Reads `Mod+Shift+P`. `Mod` is Command on Apple devices, and Control on the others. */
function parse(keys: string): Chord {
	const chord: Chord = { mod: false, ctrl: false, meta: false, alt: false, shift: false, key: '' };
	for (const part of keys.toLowerCase().split('+')) {
		const name = part.trim();
		if (MODIFIERS[name]) chord[MODIFIERS[name]] = true;
		else chord.key = NAMES[name] ?? name;
	}
	return chord;
}

/** Whether the event is the shortcut. `Mod` accepts Control and Command on all of the devices. */
export function matchesKeys(event: KeyboardEvent, keys: string): boolean {
	const chord = parse(keys);
	const key = event.key.toLowerCase();
	// A layout that is not Latin, and Option on a Mac, write a different character: the position of
	// the key tells which one it is.
	const code = /^(?:Key|Digit)(.)$/.exec(event.code)?.[1].toLowerCase();
	if (chord.key !== key && !(chord.key === code && (event.altKey || key > '\x7f'))) return false;
	const modifiers = chord.mod
		? event.ctrlKey !== event.metaKey
		: event.ctrlKey === chord.ctrl && event.metaKey === chord.meta;
	// "?" needs Shift on one keyboard and not on the other: Shift counts for letters and names only.
	const symbol = chord.key.length === 1 && !/[\p{L}\d ]/u.test(chord.key);
	return modifiers && event.altKey === chord.alt && (symbol || event.shiftKey === chord.shift);
}

/** Whether a press of the shortcut can also be text that the user types. */
export const isTypedKeys = (keys: string) => {
	const { mod, ctrl, meta, alt, key } = parse(keys);
	return !(mod || ctrl || meta || alt) && !/^f\d+$/.test(key);
};

const LABELS: Record<string, string> = {
	' ': 'Space',
	escape: 'Esc',
	enter: '↵',
	arrowup: '↑',
	arrowdown: '↓',
	arrowleft: '←',
	arrowright: '→',
	backspace: '⌫',
	delete: 'Del'
};

const capital = (key: string) => key.charAt(0).toUpperCase() + key.slice(1);

/** The keys as this device names them: `['⇧', '⌘', 'P']`, or `['Ctrl', 'Shift', 'P']`. */
export function keyLabels(keys: string, apple = isApplePlatform): string[] {
	const chord = parse(keys);
	const ctrl = chord.ctrl || (chord.mod && !apple);
	const meta = chord.meta || (chord.mod && apple);
	return [
		ctrl && (apple ? '⌃' : 'Ctrl'),
		chord.alt && (apple ? '⌥' : 'Alt'),
		chord.shift && (apple ? '⇧' : 'Shift'),
		meta && (apple ? '⌘' : 'Meta'),
		LABELS[chord.key] ?? capital(chord.key)
	].filter((label): label is string => !!label);
}

/** The value of `aria-keyshortcuts`. */
export function ariaKeys(keys: string | undefined, apple = isApplePlatform): string | undefined {
	if (!keys) return undefined;
	const chord = parse(keys);
	return [
		(chord.ctrl || (chord.mod && !apple)) && 'Control',
		(chord.meta || (chord.mod && apple)) && 'Meta',
		chord.alt && 'Alt',
		chord.shift && 'Shift',
		chord.key === ' ' ? 'Space' : capital(chord.key)
	]
		.filter(Boolean)
		.join('+');
}
