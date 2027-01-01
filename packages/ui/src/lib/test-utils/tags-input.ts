import { render, type RenderResult } from 'vitest-browser-svelte';
import { expect } from 'vitest';
import type { ComponentProps } from 'svelte';
import Fixture from '../tags-input/root/tags-input-test.svelte';

type FixtureProps = ComponentProps<typeof Fixture>;

// Written out: TypeScript cannot name the inferred type, and then the package gets no `.d.ts`.
export type RenderedTagsInput = RenderResult<typeof Fixture> & {
	/** The text field for a new tag. */
	field: HTMLInputElement;
	root: HTMLElement;
	/** The value of the parent of the root. */
	fixture: {
		setValue: (value: string[]) => void;
		getValue: () => string[] | undefined;
	};
};

export async function renderTagsInput(props: FixtureProps = {}): Promise<RenderedTagsInput> {
	const screen = await render(Fixture, { props });
	const field = screen.container.querySelector<HTMLInputElement>('[data-tags-input-input]')!;
	return {
		...screen,
		field,
		root: screen.container.querySelector<HTMLElement>('[data-tags-input-root]')!,
		fixture: screen.component as unknown as RenderedTagsInput['fixture']
	};
}

/** The tags on the page, in order, without the ones that go out. */
export function tagsOf(container: Element): string[] {
	return [...container.querySelectorAll('[data-tags-input-tag]:not([data-exiting])')].map(
		(tag) => tag.querySelector('input')?.value ?? tag.textContent!.trim()
	);
}

/** The text of the tag that the arrow keys are on. */
export function activeTag(container: Element): string | null {
	const tag = container.querySelector('[data-tags-input-tag][data-focused]');
	const field = container.querySelector('[data-tags-input-input]')!;
	// The screen reader hears the same tag that the user sees.
	expect(field.getAttribute('aria-activedescendant')).toBe(tag?.id ?? null);
	return tag?.textContent?.trim() ?? null;
}

export function announcement(): string {
	return document.querySelector('[data-live-announcer]')?.textContent ?? '';
}

/** Pastes `text` in the focused field, as the browser does for the keys of the system. */
export function paste(field: HTMLInputElement, text: string): boolean {
	const clipboardData = new DataTransfer();
	clipboardData.setData('text/plain', text);
	const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
	// Firefox drops the data that a script gives to the constructor.
	Object.defineProperty(event, 'clipboardData', { value: clipboardData });
	return field.dispatchEvent(event);
}
