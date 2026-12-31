# Focus State Contract

## Scope

Focus-state contract for composed and interactive library components.

## Canonical Attributes

- `data-focused`: focused interactive element (real focus or logical focus for active item).
- `data-focus-visible`: visible focus based on keyboard/screen-reader modality.
- `data-focus-within`: any descendant inside the composed container has focus.

## Serialization Rules

1. Attributes are serialized as presence (`"true"`) or absence.
2. Never serialize `"false"`.

## Invariants

1. On containers, `data-focus-visible` implies `data-focus-within`.
2. On items, `data-focus-visible` implies `data-focused`.
3. On external blur (focus leaves scope), clear container `data-focus-within` and `data-focus-visible`.

## Modality

- Keyboard/SR: may activate `data-focus-visible`.
- Pointer: should not activate `data-focus-visible` by default.

Canonical implementation lives in `primitives/input-modality.ts`:

- `trackInteractionModality(event, target)` records input modality transitions.
- `shouldShowFocusVisible(target)` resolves whether `data-focus-visible` should be shown.
- `focusWithModality(target, modality)` atomically sets modality + programmatic focus restore.
- Keep explicit `trackInteractionModality` calls in component keyboard/pointer handlers to guarantee deterministic modality updates before local focus-state logic runs.

## Restore focus

On overlay/popover close, the trigger shows only the focus it holds:

- `escape-key`, `close-press`, `imperative-action` => the focus returns to the trigger:
  `data-focused=true`, and `data-focus-visible=true` when the close came from the keyboard.
- `outside-press` on a focusable element => the focus stays there, and the trigger shows no
  focus attributes.
- `outside-press` on nothing focusable (the focus fell to the body) => the focus returns to
  the trigger with the pointer modality: `data-focused=true` and `data-focus-visible` absent.
  Without it a keyboard user has nowhere to continue from.
  Inside a modal popover every outside press is of this kind, because the page is inert.
- `focus-out`, `scroll` => the focus stays where the user put it.

`focusFellToBody()` and `applyTriggerCloseFocusState()` in `primitives/trigger-focus-state.ts` are the shared implementation; Popover and Menu only decide which reasons return the focus.

## Recommended Implementation

- Native visual baseline: `:focus`, `:focus-visible`, `:focus-within`.
- Use `data-*` for composed state and restore semantics.
- Avoid overengineering: centralize minimal synchronization utilities and validate with contract tests.

## Operational Template

- Use `FOCUS_STATE_REVIEW_TEMPLATE.md` for PR/release reviews (modality matrix + component status + checklist).

## Component Coverage

The following components implement this contract:

- **Popover** — trigger + content, restore focus on close.
- **Dialog** — trigger + overlay/content, nested stack support. After an outside press the restore waits a frame, because the press moves the focus to the body after the close.
- **Drawer** — trigger + overlay/content, shares the modal layer stack with Dialog. Restore also covers the `swipe` close reason (resolves to `pointer`), and retries the trigger focus after `ariaHideOutside` lifts `inert`.
- **Menu** — trigger + content, restore focus on close (`menu/root/focus-state.ts`). `Menu.ContextTrigger` is the same contract on a surface instead of a button: it registers as the trigger ref, so Escape and item selection restore focus to it. It is a tab stop by default so there is something to restore focus to.
- **Menubar** — one tab stop for all of the triggers. Each panel is a Menu, thus the restore after `Escape`, `Tab`, or an item is the one of Menu. A move to a different menu with the keyboard gives the focus to its trigger and then to its first item.
- **NavigationMenu** — triggers and links of a `<nav>`. The focus goes back to the trigger only when it was in the panel that closes, with the modality of the last interaction. A focus outside the menu closes the panel, and stays where it is.
- **PreviewCard** — links that open one card. A focus from the keyboard opens the card, and a focus after a press, or one that a closed layer gives back, does not. `Tab` goes from the link to the card and back to the page. On `Escape` the focus goes back to the link when it was in the card, and that focus opens nothing.
- **DatePicker** — segment spinbuttons, trigger, popover (calendar).
- **TimePicker** — segment spinbuttons, trigger, popover (scrollable columns). Follows the same contract as DatePicker.
- **Calendar** — grid cells with roving tabindex.
- **ComboBox** — input + listbox with virtual focus.
- **ListBox** — items with roving tabindex.
- **Link** — the anchor shows `data-focused` and `data-focus-visible`. A link that gets `disabled` while it has the focus keeps the focus with `tabindex="-1"` until the user leaves.
- **TransferList** — two ListBoxes plus move buttons. Focus is placed explicitly after every move, because the rows the user was on stop existing: it stays on the button while that button still has work, and otherwise follows the items to the destination list; a double-clicked row hands focus to whichever row took its place.
- **NumberField** — spinbutton input, stepper buttons, wheel, and pointer scrub area.
- **SearchField** — search input and clear button. Only the input shows `data-focused` and `data-focus-visible`; the root shows `data-focus-within`, and `data-focus-visible` while the input shows it. The clear button never takes the focus.
- **MessageList** — `Page Up`, `Page Down`, `Home` and `End` move the focus between the messages, which are not tab stops. The message with the focus stays in the page when it scrolls out of the viewport. When `MessageList.ScrollToLatest` goes and it has the focus, the focus goes to the viewport.
- **TagsInput** — a text field and a list of tags. The DOM focus stays in the text field, and the arrow keys give the tags a virtual focus with `aria-activedescendant`. Then the tag shows `data-focused` and `data-focus-visible`, and the text field does not. The root and the control show `data-focus-within`. After an edit in place, the focus goes back to the text field.
- **Slider** — one native range input per thumb. The thumb shows `data-focused` and `data-focus-visible` for its input, and the root shows `data-focus-within` and `data-focus-visible`. A press on the track focuses the thumb with the pointer modality, and a key press after it turns the ring on through `watchFocusVisible`.
- **Stepper** — each trigger is a button and a tab stop, with `data-focused` and `data-focus-visible`. The arrow keys also move between the triggers. After `Stepper.Next` or `Stepper.Previous`, the focus goes to the new panel. After a press on a trigger, it stays on the trigger.
- **Tooltip** — never takes the focus, and never moves it. It opens on a focus of the trigger only when `shouldShowFocusVisible` says the focus came from the keyboard, thus a focus that a script gave with the pointer modality opens nothing.
