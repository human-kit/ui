import { getContext, setContext } from 'svelte';
import type { LocalizedTable } from '../../internal/localized-strings.js';
import type { CommandContext } from '../types.js';
import type { CommandState } from './command-state.svelte.js';

export type CommandInternals = {
	readonly state: CommandState;
	readonly hotkey: string | undefined;
	/** A string of the library in the locale of the page. */
	text: (table: LocalizedTable, params?: Record<string, number>) => string;
};

const KEY = Symbol('command');

export const setCommandContext = (context: CommandInternals) => setContext(KEY, context);

export function useCommand(part: string): CommandInternals {
	const context = getContext<CommandInternals | undefined>(KEY);
	if (!context) throw new Error(`Command.${part} must be used inside a Command.Root`);
	return context;
}

/** The state of the menu around a part of your own. */
export const getCommandContext = (): CommandContext => useCommand('Root').state;
