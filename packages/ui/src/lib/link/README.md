# Link

## Description

`Link` is an `<a>` with the hover, press and focus states of the library, a disabled state, external links and the current page.

## Anatomy

- `Link.Root`

```svelte
<Link.Root href="/orders">Orders</Link.Root>
```

## Usage guidelines

- Use a link to go to a place, and `Button.Root` for an action.
- Set `current` on the link to the page where the user is.
- Set `external` for another site, and tell the user that a new tab opens.
- Give an `href`. Without it, the user cannot open the link in a new tab.

## API reference

- `Link.Root`
  - `href?: string | null`
  - `disabled?: boolean` (false)
  - `external?: boolean` (false)
  - `current?: boolean | 'page' | 'step' | 'location' | 'date' | 'time'` (false)
  - `children?: Snippet<[LinkRenderState]> | Snippet`
  - `element?: HTMLAnchorElement | null`

## Accessibility

- With an `href`, the element is a native link with no role and no `tabindex` of its own.
- A disabled link has no `href` and no tab stop. It has `role="link"` with `aria-disabled="true"`.
- A link that turns off while it has the focus keeps the focus until the user leaves.
- Without an `href`, the element has `role="link"` and a tab stop, and `Enter` clicks it.
- The component follows the focus contract: `data-focused` and `data-focus-visible`.
