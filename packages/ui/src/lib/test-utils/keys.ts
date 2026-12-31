import { server } from 'vitest/browser';

// The system of the machine, not `navigator.platform`: a test of a phone replaces that one.
const MAC = server.platform === 'darwin';

/** The keys with the modifier of the shortcuts, `Mod` in a keymap, held. */
export const mod = (keys: string) =>
	MAC ? `{Meta>}${keys}{/Meta}` : `{Control>}${keys}{/Control}`;

/** The keys that move the caret to the end of the text and to the end of the line. */
export const TEXT_END = MAC ? '{Meta>}{ArrowDown}{/Meta}' : '{Control>}{End}{/Control}';
export const LINE_END = MAC ? '{Meta>}{ArrowRight}{/Meta}' : '{End}';

/** Redo: a Mac has no `Mod+Y`. */
export const REDO = MAC ? '{Meta>}{Shift>}z{/Shift}{/Meta}' : '{Control>}y{/Control}';
