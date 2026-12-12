# @human-kit/ui

Headless and accessible UI components for **Svelte 5**. More than 40 components
give you the behavior, and you give them the styles.

**[Documentation and live demos → ui.human-kit.com](https://ui.human-kit.com)**

## Features

- **Headless.** No component has a style. Each part accepts a `class` attribute
  and shows its state in `data-*` attributes.
- **Accessible.** The components follow the WAI-ARIA Authoring Practices for
  the roles, the keyboard, and the focus.
- **Ready for each input.** The components work with a mouse, a touch screen,
  and a keyboard.
- **International.** `LocaleProvider` gives a locale to the dates, the times,
  and the numbers, and the built-in labels are in six languages.
- **Charts.** `Chart` is a set of headless, accessible chart parts.
- **Small.** Native ESM with one subpath export for each component, and one
  dependency at run time: `@floating-ui/dom`.

## By the numbers

Measured on version 1.14.0, in a production Vite build (minified, gzip). The
size is what a component adds to an app that already uses Svelte.

| Component | Size (gzip) | axe errors | Keyboard checks |
| --------- | ----------- | ---------- | --------------- |
| Toggle    | 2.7 kB      | 0          | 4/4             |
| Switch    | 4.1 kB      | 0          | 3/3             |
| Checkbox  | 6.1 kB      | 0          | 3/3             |
| Tabs      | 6.7 kB      | 0          | 6/6             |
| Dialog    | 13.3 kB     | 0          | 6/6             |
| Menu      | 25.7 kB     | 0          | 10/10           |
| Select    | 31.2 kB     | 0          | 10/10           |
| Chart     | 18.2 kB     | 0          | 2/2             |

- **Accessible by test, not by claim.** Each of the 43 measured components has
  zero axe errors, closed and open. Each one also passes every keyboard check
  for its pattern: focus moves in, stays in, returns, and Escape closes.
- **Server rendering.** Every component, the charts too, renders on the server
  with no extra setup.
- **Tested in a real browser.** More than 4,600 tests run in Chromium and in
  server rendering on each pull request.
- **Pay for what you use.** Each component is its own subpath export, so an app
  includes only the components it imports.

## Installation

```bash
npm install @human-kit/ui
```

Svelte `^5.0.0` is a peer dependency.

## Usage

Each component is a namespace of parts. Import it from the root of the package,
or from its subpath for the smallest bundle:

```svelte
<script lang="ts">
	import { Switch } from '@human-kit/ui/switch';
</script>

<Switch.Root
	aria-label="Notifications"
	class="h-5 w-9 rounded-full bg-neutral-300 p-0.5 data-[checked=true]:bg-black"
>
	<Switch.Thumb class="block size-4 rounded-full bg-white data-[checked=true]:translate-x-4" />
</Switch.Root>
```

Each component page in the documentation gives the anatomy, the data
attributes, and the full API reference.

## The human-kit family

`@human-kit/ui` is one of the [human-kit](https://human-kit.com) libraries for
Svelte 5.

- [human-kit design](https://design.human-kit.com) gives you the same parts,
  styled and finished, to copy into your app.
- [human-kit.com](https://human-kit.com) presents the family.

## License

[MIT](./LICENSE) © Agustin Delgado
