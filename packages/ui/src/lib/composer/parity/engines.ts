import { ComposerContext } from '../root/context.svelte.js';
import { createComposerSchema, mentionNodeSpec } from '../core/schema.js';
import { createMentionPlugin } from '../mention/plugin.js';
import * as ReferenceContext from './reference/context.svelte.js';
import * as referenceSchema from './reference/schema.js';
import * as referenceMention from './reference/mention-plugin.js';

import * as selections from '../../internal/editor/state/index.js';
import * as referenceState from 'prosemirror-state';

/** The parts of a composer that the benchmark uses, on one engine. */
export type Engine = {
	name: 'prosemirror' | 'own';
	Context: typeof ComposerContext;
	createSchema: typeof createComposerSchema;
	mentionNodeSpec: typeof mentionNodeSpec;
	createMentionPlugin: typeof createMentionPlugin;
	selection: Pick<typeof selections, 'AllSelection' | 'NodeSelection' | 'TextSelection'>;
};

export const reference = {
	name: 'prosemirror',
	Context: ReferenceContext.ComposerContext,
	createSchema: referenceSchema.createComposerSchema,
	mentionNodeSpec: referenceSchema.mentionNodeSpec,
	createMentionPlugin: referenceMention.createMentionPlugin,
	selection: referenceState
} as unknown as Engine;

export const own: Engine = {
	name: 'own',
	Context: ComposerContext,
	createSchema: createComposerSchema,
	mentionNodeSpec,
	createMentionPlugin,
	selection: selections
};
