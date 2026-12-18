<script lang="ts">
	import { mount, unmount, untrack } from 'svelte';
	import { useMentionContext } from '../../mention/root/context.js';
	import { getComposerContext } from '../root/context.svelte.js';
	import type { ComposerMentionProps } from '../types.js';
	import Chip from './chip.svelte';
	import { createMentionPlugin } from './plugin.js';

	let { node = 'mention', chip, pasteMarkup = true }: ComposerMentionProps = $props();

	const composer = getComposerContext();
	const mention = useMentionContext('Composer.Mention');
	const controller = mention.controller;
	const nodeName = untrack(() => node);
	if (!composer.schema.nodes[nodeName]) {
		throw new Error(
			`Composer.Mention needs a "${nodeName}" node in the schema. Add it with createComposerSchema({ nodes: { ${nodeName}: mentionNodeSpec } }).`
		);
	}

	const renderChip = untrack(() => chip);
	const plugin = createMentionPlugin({
		controller,
		nodeName,
		triggers: () => mention.triggerChars,
		pasteMarkup: () => pasteMarkup,
		renderChip: renderChip
			? (target, token) => {
					const instance = mount(Chip, { target, props: { chip: renderChip, token } });
					return () => void unmount(instance);
				}
			: undefined
	});

	$effect(() => untrack(() => composer.addPlugins([plugin])));

	// While the suggestions show, the editable element points to the list and to the active
	// option. It keeps its textbox role.
	$effect(() => {
		const dom = composer.view?.dom;
		if (!dom) return;
		const open = controller.open;
		const set = (name: string, value: string | undefined) => {
			if (value === undefined) dom.removeAttribute(name);
			else dom.setAttribute(name, value);
		};
		set('aria-autocomplete', 'list');
		set('aria-haspopup', open ? 'listbox' : undefined);
		set('aria-controls', open ? controller.listboxId : undefined);
		set('aria-activedescendant', open ? controller.activeOptionId : undefined);
		set('data-mention-open', open ? '' : undefined);
		set('data-trigger', open ? controller.match?.trigger : undefined);
		return () => {
			for (const name of [
				'aria-autocomplete',
				'aria-haspopup',
				'aria-controls',
				'aria-activedescendant',
				'data-mention-open',
				'data-trigger'
			]) {
				dom.removeAttribute(name);
			}
		};
	});
</script>
