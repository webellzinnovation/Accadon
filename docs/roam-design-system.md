# Roam design system, the rules every page is checked against

Source of truth for the roam language. Derived from the UR design system sheet v1.2 and the
radius rule he set on 2026-12-15. If a page disagrees with this file, the page is wrong.

## Shape: the radius scale

Radius follows the size of the thing. A short box gets a short curve and a tall card gets a
wider one, so the curve carries the same optical weight whatever the box is. Nothing gets a
number because its neighbour has it.

| Element | Radius |
| --- | --- |
| Chips and small pills sitting in rows | 12 |
| Small icon squares inside figure cards and the header | 14 to 16 |
| Inputs, selects, the search field | 18 |
| Cards up to about 180px tall | 24 |
| Cards taller than about 180px (chart cards, list cards, the account cards) | 32 |
| The create sheet and dialogs | 32 to 36 |
| Buttons | full pill, 999 |

Tokens live in `src/roam-theme.css` as `--ur-rs-*` (chip, icon, input, card-short, card-tall,
sheet, pill). `--app-input-radius` reads the input token, so every input in the app follows
from one place.

## The concentric rule

An element inside a rounded container is the container's radius minus the gap between them,
clamped so it never drops below 6px. That is what makes two curves run parallel instead of
fighting.

- Figure card 24, icon inset 8, icon 16.
- Dashboard accordion 24, rows inset 16, rows 8.
- A card inside a sheet takes the sheet's radius minus the gap.

The rule governs nested surfaces: cards, panels, rows, sheets. Chips, inputs and buttons keep
the scale value for their own size, because their curve is about the box, not the parent.

## Spacing

Only 4, 8, 12, 16, 24, 32, 40, 48, 64. No invented steps.

## Colour

Ten colours, no more: cobalt `#4169F5`, lime `#D7FF35`, black `#111111`, white `#FFFFFF`,
ivory `#F7F5F0`, grey `#9998A6`, pink `#EA87ED`, cyan `#8EE5F0`, mint `#B8F5B9`, yellow
`#F9E99C`. No lavender, no orange.

## Type

Bold condensed for headlines and titles. One meaning-carrying word in serif italic per
headline, never a whole line, never in body copy or labels. Clean sans for body and UI.
Monospace for meta and labels.

## Motion

Under 300ms, eased never linear, hit areas at least 44px. Overlays blur the page behind
(6px at 390, 4px at 768, 3px at 1280 and up, with the tint lightening as the blur softens),
settle the page back slightly, and clear the blur on every close route. Reduced motion drops
scale and spring and keeps a crossfade.
